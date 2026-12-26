import type {
  ClientInputState,
  GameWorldState,
  MazeData,
  TankState,
} from '../shared/gameTypes.ts';
import {
  type PolyEdge,
  buildPolygonEdges,
  stepTankMovement,
} from '../shared/tankEngine.ts';
import { normalizeAngle, shortestAngleDiff } from './snapshotBuffer.ts';

export const FIXED_SIM_DT = 1 / 60;
export const SOFT_CORRECTION_PX = 4;
export const SNAP_THRESHOLD_PX = 60;
const MAX_PENDING_INPUTS = 180;
const MAX_PREDICT_STEPS_PER_FRAME = 6;

export interface PendingInput {
  seq: number;
  input: ClientInputState;
  dt: number;
}

export interface PredictionDebugStats {
  pendingCount: number;
  lastErrorPx: number;
}

export class TankPredictor {
  private predictedTank: TankState | null = null;
  private pendingInputs: PendingInput[] = [];
  private accumulator = 0;
  private errorX = 0;
  private errorY = 0;
  private errorZ = 0;
  private errorAngle = 0;
  private errorCameraYaw = 0;
  private errorCameraPitch = 0;
  private lastErrorPx = 0;
  private lastRoundNumber = -1;
  private lastAlive = false;
  private cachedMazeRef: MazeData | null = null;
  private cachedPolyEdges: PolyEdge[] = [];
  private lastStepMoved = false;
  private lastStepTurned = false;
  private lastTurnRate = 0;

  reset(): void {
    this.predictedTank = null;
    this.pendingInputs = [];
    this.accumulator = 0;
    this.errorX = 0;
    this.errorY = 0;
    this.errorZ = 0;
    this.errorAngle = 0;
    this.errorCameraYaw = 0;
    this.errorCameraPitch = 0;
    this.lastErrorPx = 0;
    this.lastRoundNumber = -1;
    this.lastAlive = false;
    this.cachedMazeRef = null;
    this.cachedPolyEdges = [];
    this.lastStepMoved = false;
    this.lastStepTurned = false;
    this.lastTurnRate = 0;
  }

  private getPolyEdges(maze: MazeData): PolyEdge[] {
    if (this.cachedMazeRef !== maze) {
      this.cachedMazeRef = maze;
      this.cachedPolyEdges = buildPolygonEdges(maze.polygonBoundary);
    }
    return this.cachedPolyEdges;
  }

  step(
    rawDt: number,
    input: ClientInputState,
    seq: number,
    maze: MazeData,
    allowMove: boolean
  ): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.1);

    // Decay visual reconciliation offset toward 0 smoothly without adding input lag
    const errMag = Math.hypot(this.errorX, this.errorY);
    if (
      errMag > 0.05 ||
      Math.abs(this.errorZ) > 0.05 ||
      Math.abs(this.errorAngle) > 0.002 ||
      Math.abs(this.errorCameraYaw) > 0.002 ||
      Math.abs(this.errorCameraPitch) > 0.002
    ) {
      const rate = errMag < SOFT_CORRECTION_PX ? 10 : 22;
      const factor = Math.exp(-rate * dt);
      this.errorX *= factor;
      this.errorY *= factor;
      this.errorZ *= factor;
      this.errorAngle *= factor;
      this.errorCameraYaw *= factor;
      this.errorCameraPitch *= factor;
      if (Math.hypot(this.errorX, this.errorY) < 0.05) {
        this.errorX = 0;
        this.errorY = 0;
      }
      if (Math.abs(this.errorZ) < 0.05) this.errorZ = 0;
      if (Math.abs(this.errorAngle) < 0.002) {
        this.errorAngle = 0;
      }
      if (Math.abs(this.errorCameraYaw) < 0.002) this.errorCameraYaw = 0;
      if (Math.abs(this.errorCameraPitch) < 0.002) this.errorCameraPitch = 0;
    } else {
      this.errorX = 0;
      this.errorY = 0;
      this.errorZ = 0;
      this.errorAngle = 0;
      this.errorCameraYaw = 0;
      this.errorCameraPitch = 0;
    }

    if (!this.predictedTank || !this.predictedTank.alive || !allowMove) {
      this.accumulator = 0;
      return;
    }

    const polyEdges = this.getPolyEdges(maze);
    this.accumulator += dt;

    let steps = 0;
    while (
      this.accumulator >= FIXED_SIM_DT &&
      steps < MAX_PREDICT_STEPS_PER_FRAME
    ) {
      this.accumulator -= FIXED_SIM_DT;
      steps += 1;

      const cleanInput: ClientInputState = {
        up: Boolean(input.up),
        down: Boolean(input.down),
        left: Boolean(input.left),
        right: Boolean(input.right),
        fire: Boolean(input.fire),
        joyX: input.joyX ?? 0,
        joyY: input.joyY ?? 0,
        ...(maze.is3d && steps === 1 && (input.aimDeltaX || input.aimDeltaY)
          ? { aimDeltaX: input.aimDeltaX ?? 0, aimDeltaY: input.aimDeltaY ?? 0 }
          : {}),
      };

      const prevX = this.predictedTank.x;
      const prevY = this.predictedTank.y;
      const prevAngle = this.predictedTank.angle;
      stepTankMovement(
        this.predictedTank,
        cleanInput,
        maze,
        FIXED_SIM_DT,
        polyEdges
      );
      const movedSq = (this.predictedTank.x - prevX) ** 2 + (this.predictedTank.y - prevY) ** 2;
      const dAng = shortestAngleDiff(prevAngle, this.predictedTank.angle);
      this.lastStepMoved = movedSq > 0.0004;
      this.lastStepTurned = Math.abs(dAng) > 0.0001;
      this.lastTurnRate = dAng / FIXED_SIM_DT;

      this.pendingInputs.push({
        seq,
        input: cleanInput,
        dt: FIXED_SIM_DT,
      });
      if (this.pendingInputs.length > MAX_PENDING_INPUTS) {
        this.pendingInputs.shift();
      }
    }

    // Clamp excess backlog to avoid spiral of death after tab backgrounding
    if (this.accumulator > FIXED_SIM_DT * 2) {
      this.accumulator = 0;
    }
  }

  reconcile(
    serverWorld: GameWorldState,
    myPlayerId: string,
    lastProcessedSeq?: number
  ): void {
    const serverTank = serverWorld.tanks.find((t) => t.id === myPlayerId);
    if (!serverTank) {
      this.reset();
      return;
    }

    const roundChanged =
      this.lastRoundNumber !== -1 &&
      this.lastRoundNumber !== serverWorld.roundNumber;
    const respawned = !this.lastAlive && serverTank.alive;
    const died = !serverTank.alive;

    this.lastRoundNumber = serverWorld.roundNumber;
    this.lastAlive = serverTank.alive;

    if (!this.predictedTank || roundChanged || respawned || died) {
      this.predictedTank = { ...serverTank };
      this.pendingInputs = [];
      this.accumulator = 0;
      this.errorX = 0;
      this.errorY = 0;
      this.errorZ = 0;
      this.errorAngle = 0;
      this.errorCameraYaw = 0;
      this.errorCameraPitch = 0;
      this.lastErrorPx = 0;
      return;
    }

    const oldVisualX = this.predictedTank.x + this.errorX;
    const oldVisualY = this.predictedTank.y + this.errorY;
    const oldVisualZ = (this.predictedTank.z ?? 0) + this.errorZ;
    const oldVisualAngle = normalizeAngle(
      this.predictedTank.angle + this.errorAngle
    );
    const oldVisualYaw = normalizeAngle(
      (this.predictedTank.cameraYaw ?? this.predictedTank.angle) + this.errorCameraYaw
    );
    const oldVisualPitch = (this.predictedTank.cameraPitch ?? 0) + this.errorCameraPitch;

    if (lastProcessedSeq !== undefined) {
      while (
        this.pendingInputs.length > 0 &&
        this.pendingInputs[0].seq <= lastProcessedSeq
      ) {
        this.pendingInputs.shift();
      }
    }

    const reconciled: TankState = { ...serverTank };
    const polyEdges = this.getPolyEdges(serverWorld.maze);
    for (let i = 0; i < this.pendingInputs.length; i += 1) {
      const pending = this.pendingInputs[i];
      stepTankMovement(
        reconciled,
        pending.input,
        serverWorld.maze,
        pending.dt,
        polyEdges
      );
    }

    const dx = oldVisualX - reconciled.x;
    const dy = oldVisualY - reconciled.y;
    const errDist = Math.hypot(dx, dy);
    this.lastErrorPx = errDist;

    if (errDist > SNAP_THRESHOLD_PX) {
      this.errorX = 0;
      this.errorY = 0;
      this.errorZ = 0;
      this.errorAngle = 0;
      this.errorCameraYaw = 0;
      this.errorCameraPitch = 0;
    } else {
      this.errorX = dx;
      this.errorY = dy;
      this.errorAngle = shortestAngleDiff(reconciled.angle, oldVisualAngle);
      if (serverWorld.maze.is3d) {
        this.errorZ = oldVisualZ - (reconciled.z ?? 0);
        this.errorCameraYaw = shortestAngleDiff(
          reconciled.cameraYaw ?? reconciled.angle,
          oldVisualYaw
        );
        this.errorCameraPitch = oldVisualPitch - (reconciled.cameraPitch ?? 0);
      } else {
        this.errorZ = 0;
        this.errorCameraYaw = 0;
        this.errorCameraPitch = 0;
      }
    }

    this.predictedTank = reconciled;
  }

  getRenderTank(fallbackServerTank: TankState): TankState {
    if (!this.predictedTank || !this.predictedTank.alive || !fallbackServerTank.alive) {
      return fallbackServerTank;
    }
    const subDt = Math.min(Math.max(this.accumulator, 0), FIXED_SIM_DT);
    const subX = this.lastStepMoved ? this.predictedTank.vx * subDt : 0;
    const subY = this.lastStepMoved ? this.predictedTank.vy * subDt : 0;
    const subAng = this.lastStepTurned ? this.lastTurnRate * subDt : 0;
    const is3d =
      this.predictedTank.z !== undefined ||
      this.predictedTank.cameraYaw !== undefined ||
      fallbackServerTank.z !== undefined;
    return {
      ...fallbackServerTank,
      x: this.predictedTank.x + subX + this.errorX,
      y: this.predictedTank.y + subY + this.errorY,
      angle: normalizeAngle(this.predictedTank.angle + subAng + this.errorAngle),
      vx: this.predictedTank.vx,
      vy: this.predictedTank.vy,
      ...(is3d
        ? {
            z: (this.predictedTank.z ?? fallbackServerTank.z ?? 0) + this.errorZ,
            cameraYaw: normalizeAngle(
              (this.predictedTank.cameraYaw ?? this.predictedTank.angle) + this.errorCameraYaw
            ),
            cameraPitch:
              (this.predictedTank.cameraPitch ?? fallbackServerTank.cameraPitch ?? 0) +
              this.errorCameraPitch,
          }
        : {}),
    };
  }

  getStats(): PredictionDebugStats {
    return {
      pendingCount: this.pendingInputs.length,
      lastErrorPx: this.lastErrorPx,
    };
  }
}
