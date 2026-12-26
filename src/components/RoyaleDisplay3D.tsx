import { useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import type {
  GameEvent,
  GameWorldState,
  MazeData,
  TankState,
} from '../shared/gameTypes.ts';
import { TANK_PALETTES } from '../shared/gameTypes.ts';
import {
  BARREL_LENGTH,
  BARREL_MOUNT_HEIGHT_3D,
  TANK_RADIUS,
  WALL_HEIGHT_3D,
  computeCameraPose3D,
  sampleTerrainHeight,
} from '../shared/tankEngine.ts';
import type { SnapshotBuffer } from '../net/snapshotBuffer.ts';

interface RoyaleDisplay3DProps {
  worldRef: MutableRefObject<GameWorldState | null>;
  eventQueueRef: MutableRefObject<GameEvent[]>;
  snapshotBufferRef: MutableRefObject<SnapshotBuffer | null>;
}

interface PanelRect {
  id: string;
  /** CSS percentage coordinates from top-left for HTML overlays */
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  /** WebGL bottom-left normalized coordinates [0..1] */
  glX: number;
  glY: number;
  glW: number;
  glH: number;
}

interface TankRig {
  root: THREE.Group;
  turretGroup: THREE.Group;
  barrelPivot: THREE.Group;
  barrelMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  darkMat: THREE.MeshStandardMaterial;
}

interface TracerEffect {
  beam: THREE.Mesh;
  impact: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface BurstEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface PanelHudInfo {
  id: string;
  name: string;
  color: string;
  score: number;
  alive: boolean;
  disabled: boolean;
  rect: PanelRect;
}

/**
 * Compute strictly equal-sized split-screen panels (max 4).
 * 1 -> full, 2 -> 2 equal columns, 3 -> 3 equal columns, 4 -> 2x2 grid.
 */
function computeEqualPanels(ids: string[]): PanelRect[] {
  const count = Math.min(Math.max(ids.length, 0), 4);
  if (count === 0) return [];
  if (count === 1) {
    return [
      {
        id: ids[0],
        leftPct: 0,
        topPct: 0,
        widthPct: 100,
        heightPct: 100,
        glX: 0,
        glY: 0,
        glW: 1,
        glH: 1,
      },
    ];
  }
  if (count === 2) {
    return ids.slice(0, 2).map((id, i) => ({
      id,
      leftPct: i * 50,
      topPct: 0,
      widthPct: 50,
      heightPct: 100,
      glX: i * 0.5,
      glY: 0,
      glW: 0.5,
      glH: 1,
    }));
  }
  if (count === 3) {
    const w = 1 / 3;
    return ids.slice(0, 3).map((id, i) => ({
      id,
      leftPct: i * (100 / 3),
      topPct: 0,
      widthPct: 100 / 3,
      heightPct: 100,
      glX: i * w,
      glY: 0,
      glW: w,
      glH: 1,
    }));
  }
  // 4 players -> 2x2 equal grid
  return ids.slice(0, 4).map((id, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2); // 0 = top row, 1 = bottom row
    return {
      id,
      leftPct: col * 50,
      topPct: row * 50,
      widthPct: 50,
      heightPct: 50,
      glX: col * 0.5,
      glY: row === 0 ? 0.5 : 0,
      glW: 0.5,
      glH: 0.5,
    };
  });
}

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const info = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/.test(info);
  } catch {
    return false;
  }
}

function createTerrainGroup(maze: MazeData): THREE.Group {
  const group = new THREE.Group();
  const segX = Math.max(maze.cols * 4, 24);
  const segZ = Math.max(maze.rows * 4, 20);
  const geo = new THREE.PlaneGeometry(maze.width, maze.height, segX, segZ);
  // Rotate so geometry lies in XZ plane with +Y up
  geo.rotateX(-Math.PI / 2);
  // Shift from centered [-w/2..w/2] to [0..w], [0..h]
  geo.translate(maze.width / 2, 0, maze.height / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const lowCol = new THREE.Color('#D8D0BE'); // warm limestone valley
  const midCol = new THREE.Color('#C7C0A8'); // sage sandstone
  const highCol = new THREE.Color('#B89A78'); // warm ochre ridge
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const wx = pos.getX(i);
    const wz = pos.getZ(i);
    const h = sampleTerrainHeight(maze, wx, wz);
    pos.setY(i, h);
    const t = THREE.MathUtils.clamp(h / 54, 0, 1);
    if (t < 0.5) {
      tmpCol.copy(lowCol).lerp(midCol, t * 2);
    } else {
      tmpCol.copy(midCol).lerp(highCol, (t - 0.5) * 2);
    }
    // Subtle checkerboard cell tinting for crisp speed/distance perception
    const cellX = Math.floor(wx / maze.cellSize);
    const cellZ = Math.floor(wz / maze.cellSize);
    const shade = (cellX + cellZ) % 2 === 0 ? 1.02 : 0.94;
    colors[i * 3] = tmpCol.r * shade;
    colors[i * 3 + 1] = tmpCol.g * shade;
    colors[i * 3 + 2] = tmpCol.b * shade;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.FrontSide,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  group.add(terrainMesh);

  // Subtle skirt below arena edges so terrain feels like a solid tabletop diorama
  const skirtMat = new THREE.MeshStandardMaterial({
    color: '#9B9280',
    roughness: 0.95,
    metalness: 0,
  });
  const skirtThickness = 24;
  const skirtGeo = new THREE.BoxGeometry(maze.width + skirtThickness, 48, maze.height + skirtThickness);
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.set(maze.width / 2, -25, maze.height / 2);
  group.add(skirt);

  // 3D maze walls seated flush into local terrain height (never floating)
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#4B515B',
    roughness: 0.78,
    metalness: 0.08,
  });
  const wallCapMat = new THREE.MeshStandardMaterial({
    color: '#D97B56',
    roughness: 0.65,
    metalness: 0.05,
  });

  const sinkDepth = 26;
  const capHeight = 3.2;
  for (let i = 0; i < maze.walls.length; i += 1) {
    const w = maze.walls[i];
    const cx = w.x + w.w / 2;
    const cy = w.y + w.h / 2;
    const baseH = sampleTerrainHeight(maze, cx, cy);
    const hMin = Math.min(
      baseH,
      sampleTerrainHeight(maze, w.x, w.y),
      sampleTerrainHeight(maze, w.x + w.w, w.y),
      sampleTerrainHeight(maze, w.x, w.y + w.h),
      sampleTerrainHeight(maze, w.x + w.w, w.y + w.h)
    );
    const topY = baseH + WALL_HEIGHT_3D;
    const botY = hMin - sinkDepth;
    const totalH = Math.max(12, topY - botY);

    const wallGeo = new THREE.BoxGeometry(w.w, totalH, w.h);
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.set(cx, botY + totalH / 2, cy);
    group.add(wallMesh);

    const capGeo = new THREE.BoxGeometry(w.w + 1.2, capHeight, w.h + 1.2);
    const capMesh = new THREE.Mesh(capGeo, wallCapMat);
    capMesh.position.set(cx, topY + capHeight / 2 - 0.5, cy);
    group.add(capMesh);
  }

  return group;
}

function createTankRig(tank: TankState): TankRig {
  const palette = TANK_PALETTES[tank.color] ?? TANK_PALETTES.crimson;
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: palette.body,
    roughness: 0.48,
    metalness: 0.16,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: palette.dark,
    roughness: 0.62,
    metalness: 0.18,
  });
  const treadMat = new THREE.MeshStandardMaterial({
    color: '#252930',
    roughness: 0.88,
    metalness: 0.08,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#2E343D',
    roughness: 0.35,
    metalness: 0.55,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#FFFBEB',
    emissive: '#FDE68A',
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });

  // Soft grounded contact shadow disc (zero dynamic shadows needed)
  const shadowGeo = new THREE.CircleGeometry(TANK_RADIUS * 1.18, 16);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#1C2026',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.position.y = 0.6;
  root.add(shadowDisc);

  // Left & right armored treads (local +X is hull front)
  const treadGeo = new THREE.BoxGeometry(28, 7.5, 6.2);
  const leftTread = new THREE.Mesh(treadGeo, treadMat);
  leftTread.position.set(0, 3.8, -10.4);
  root.add(leftTread);
  const rightTread = new THREE.Mesh(treadGeo, treadMat);
  rightTread.position.set(0, 3.8, 10.4);
  root.add(rightTread);

  // Lower hull chassis
  const lowerHullGeo = new THREE.BoxGeometry(25, 7, 16);
  const lowerHull = new THREE.Mesh(lowerHullGeo, darkMat);
  lowerHull.position.set(0, 6.2, 0);
  root.add(lowerHull);

  // Upper beveled hull armor
  const upperHullGeo = new THREE.BoxGeometry(22, 5.2, 14.5);
  const upperHull = new THREE.Mesh(upperHullGeo, bodyMat);
  upperHull.position.set(-0.5, 11, 0);
  root.add(upperHull);

  // Front headlight visor strip (makes hull facing unmistakably clear!)
  const visorGeo = new THREE.BoxGeometry(1.8, 2.2, 10.5);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(12.2, 7.6, 0);
  root.add(visor);

  // Rear twin exhaust stacks
  const exhaustGeo = new THREE.CylinderGeometry(1.4, 1.6, 4.5, 8);
  const exL = new THREE.Mesh(exhaustGeo, steelMat);
  exL.position.set(-12.2, 9.2, -4.5);
  root.add(exL);
  const exR = new THREE.Mesh(exhaustGeo, steelMat);
  exR.position.set(-12.2, 9.2, 4.5);
  root.add(exR);

  // Independent rotating turret group
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, BARREL_MOUNT_HEIGHT_3D, 0);
  root.add(turretGroup);

  const turretGeo = new THREE.CylinderGeometry(7.6, 8.8, 6.2, 10);
  const turretMesh = new THREE.Mesh(turretGeo, bodyMat);
  turretMesh.position.y = 0.6;
  turretGroup.add(turretMesh);

  const cupolaGeo = new THREE.CylinderGeometry(3.5, 4.1, 2.2, 8);
  const cupola = new THREE.Mesh(cupolaGeo, darkMat);
  cupola.position.set(-1.2, 4.2, 0);
  turretGroup.add(cupola);

  // Elevating barrel pivot inside turret
  const barrelPivot = new THREE.Group();
  barrelPivot.position.set(4.5, 0.2, 0);
  turretGroup.add(barrelPivot);

  const barrelGeo = new THREE.CylinderGeometry(1.75, 2.15, BARREL_LENGTH, 8);
  barrelGeo.rotateZ(-Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, steelMat);
  barrelMesh.position.set(BARREL_LENGTH / 2 - 1, 0, 0);
  barrelPivot.add(barrelMesh);

  // Optional shield dome (toggled by tank.hasShield)
  const shieldGeo = new THREE.SphereGeometry(TANK_RADIUS * 1.45, 14, 10);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.22,
    wireframe: true,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.y = 11;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  return {
    root,
    turretGroup,
    barrelPivot,
    barrelMesh,
    shieldMesh,
    bodyMat,
    darkMat,
  };
}

function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        for (const m of mat) m.dispose();
      } else {
        mat?.dispose();
      }
    }
  });
}

export function RoyaleDisplay3D({
  worldRef,
  eventQueueRef,
  snapshotBufferRef,
}: RoyaleDisplay3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [panels, setPanels] = useState<PanelHudInfo[]>([]);
  const lastPanelSigRef = useRef<string>('');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    const isSoftwareGl = detectSoftwareGl(renderer);
    const maxDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(maxDpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = false;
    renderer.setClearColor('#DCE4EB', 1);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#DCE4EB');
    scene.fog = new THREE.Fog('#DCE4EB', 340, 1180);

    // Warm sunlit key + cool sky hemisphere fill
    const hemiLight = new THREE.HemisphereLight('#F0F7FF', '#9C8F78', 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF3DC', 1.65);
    keyLight.position.set(260, 480, 180);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#B8D4F5', 0.45);
    rimLight.position.set(-220, 180, -240);
    scene.add(rimLight);

    // Reusable geometries for tracers & impact bursts
    const tracerGeo = new THREE.CylinderGeometry(1.4, 1.4, 1, 6);
    tracerGeo.rotateX(Math.PI / 2); // Align cylinder along +Z for easy lookAt
    const impactGeo = new THREE.SphereGeometry(5.5, 10, 8);
    const burstGeo = new THREE.SphereGeometry(14, 12, 10);

    let terrainGroup: THREE.Group | null = null;
    let builtMazeRef: MazeData | null = null;
    let builtRound = -1;

    const tankRigs = new Map<string, TankRig>();
    const cameras = new Map<string, THREE.PerspectiveCamera>();
    const tracers: TracerEffect[] = [];
    const bursts: BurstEffect[] = [];

    // Pre-allocated math helpers for zero GC inside render loop
    const vecStart = new THREE.Vector3();
    const vecEnd = new THREE.Vector3();
    const vecMid = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    const upVec = new THREE.Vector3(0, 1, 0);

    let viewW = width;
    let viewH = height;

    const handleResize = () => {
      const nw = Math.max(container.clientWidth, 1);
      const nh = Math.max(container.clientHeight, 1);
      viewW = nw;
      viewH = nh;
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(nw, nh, false);
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(container);
    window.addEventListener('resize', handleResize);

    const spawnTracer = (ev: GameEvent) => {
      if (
        ev.x2 === undefined ||
        ev.y2 === undefined ||
        ev.z === undefined ||
        ev.z2 === undefined
      ) {
        return;
      }
      const colorHex = ev.color ? TANK_PALETTES[ev.color]?.body ?? '#F59E0B' : '#F59E0B';
      vecStart.set(ev.x, ev.z, ev.y);
      vecEnd.set(ev.x2, ev.z2, ev.y2);
      const len = Math.max(vecStart.distanceTo(vecEnd), 4);
      vecMid.copy(vecStart).add(vecEnd).multiplyScalar(0.5);

      const beamMat = new THREE.MeshBasicMaterial({
        color: '#FFF7ED',
        transparent: true,
        opacity: 0.95,
      });
      const beam = new THREE.Mesh(tracerGeo, beamMat);
      beam.position.copy(vecMid);
      beam.scale.set(1, 1, len);
      beam.lookAt(vecEnd);
      scene.add(beam);

      const impactMat = new THREE.MeshBasicMaterial({
        color: ev.hitTankId ? '#EF4444' : colorHex,
        transparent: true,
        opacity: 0.95,
      });
      const impact = new THREE.Mesh(impactGeo, impactMat);
      impact.position.copy(vecEnd);
      scene.add(impact);

      tracers.push({ beam, impact, life: 0.24, maxLife: 0.24 });
    };

    const spawnBurst = (wx: number, wy: number, wz: number, colorHex: string, maxScale: number) => {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
      });
      const mesh = new THREE.Mesh(burstGeo, mat);
      mesh.position.set(wx, wz + 10, wy);
      mesh.scale.setScalar(0.4);
      scene.add(mesh);
      bursts.push({ mesh, life: 0.42, maxLife: 0.42, maxScale });
    };

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        timeoutId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(renderFrame);
        }, 48);
      } else {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const renderFrame = (nowMs: number) => {
      if (disposed) return;
      const dt = Math.min(Math.max((nowMs - lastTime) / 1000, 0), 0.05);
      lastTime = nowMs;

      const world =
        snapshotBufferRef.current?.sample(nowMs) ?? worldRef.current;

      // Consume queued events for crisp laser tracers & explosion bursts
      const queue = eventQueueRef.current;
      if (queue.length > 0 && world) {
        while (queue.length > 0) {
          const ev = queue.shift();
          if (!ev) continue;
          if (ev.type === 'shot3d') {
            spawnTracer(ev);
          } else if (ev.type === 'explosion') {
            const hz = sampleTerrainHeight(world.maze, ev.x, ev.y);
            const hex = ev.color ? TANK_PALETTES[ev.color]?.body ?? '#F97316' : '#F97316';
            spawnBurst(ev.x, ev.y, hz, hex, 2.8);
          }
        }
      }

      if (world && world.maze) {
        // Rebuild 3D terrain & walls when maze/round changes
        if (world.maze !== builtMazeRef || world.roundNumber !== builtRound) {
          if (terrainGroup) {
            scene.remove(terrainGroup);
            disposeObjectTree(terrainGroup);
            terrainGroup = null;
          }
          builtMazeRef = world.maze;
          builtRound = world.roundNumber;
          terrainGroup = createTerrainGroup(world.maze);
          scene.add(terrainGroup);
        }

        // Sync tank rigs
        const activeIds = new Set<string>();
        for (let i = 0; i < world.tanks.length; i += 1) {
          const tank = world.tanks[i];
          activeIds.add(tank.id);
          let rig = tankRigs.get(tank.id);
          if (!rig) {
            rig = createTankRig(tank);
            tankRigs.set(tank.id, rig);
            scene.add(rig.root);
          }
          const palette = TANK_PALETTES[tank.color] ?? TANK_PALETTES.crimson;
          rig.bodyMat.color.set(palette.body);
          rig.darkMat.color.set(palette.dark);

          rig.root.visible = tank.alive;
          if (tank.alive) {
            const groundY = tank.z ?? sampleTerrainHeight(world.maze, tank.x, tank.y);
            rig.root.position.set(tank.x, groundY, tank.y);
            // Hull rotation depends ONLY on tank.angle (never cameraYaw)
            rig.root.rotation.y = -tank.angle;

            const yaw = tank.cameraYaw ?? tank.angle;
            const pitch = tank.cameraPitch ?? 0;
            // Turret & barrel track independent camera aim direction
            rig.turretGroup.rotation.y = -(yaw - tank.angle);
            rig.barrelPivot.rotation.z = pitch;
            rig.barrelMesh.position.x = BARREL_LENGTH / 2 - 1 - tank.recoil * 4.5;
            rig.shieldMesh.visible = Boolean(tank.hasShield);
          }
        }

        // Clean up removed tanks
        for (const [id, rig] of tankRigs.entries()) {
          if (!activeIds.has(id)) {
            scene.remove(rig.root);
            disposeObjectTree(rig.root);
            tankRigs.delete(id);
            cameras.delete(id);
          }
        }

        // Update tracer & burst lifetimes
        for (let i = tracers.length - 1; i >= 0; i -= 1) {
          const tr = tracers[i];
          tr.life -= dt;
          if (tr.life <= 0) {
            scene.remove(tr.beam);
            scene.remove(tr.impact);
            (tr.beam.material as THREE.Material).dispose();
            (tr.impact.material as THREE.Material).dispose();
            tracers.splice(i, 1);
          } else {
            const ratio = tr.life / tr.maxLife;
            (tr.beam.material as THREE.MeshBasicMaterial).opacity = ratio;
            (tr.impact.material as THREE.MeshBasicMaterial).opacity = ratio;
            tr.impact.scale.setScalar(0.8 + (1 - ratio) * 1.4);
          }
        }
        for (let i = bursts.length - 1; i >= 0; i -= 1) {
          const b = bursts[i];
          b.life -= dt;
          if (b.life <= 0) {
            scene.remove(b.mesh);
            (b.mesh.material as THREE.Material).dispose();
            bursts.splice(i, 1);
          } else {
            const ratio = b.life / b.maxLife;
            (b.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.85;
            b.mesh.scale.setScalar(0.4 + (1 - ratio) * b.maxScale);
          }
        }

        // Equal-sized split-screen layout re-flowing live on player count change (max 4)
        const panelTanks = world.tanks.slice(0, 4);
        const rects = computeEqualPanels(panelTanks.map((t) => t.id));

        const sig = panelTanks
          .map((t) => `${t.id}:${t.name}:${t.color}:${t.score}:${t.alive ? 1 : 0}:${t.disabled ? 1 : 0}`)
          .join('|');
        if (sig !== lastPanelSigRef.current) {
          lastPanelSigRef.current = sig;
          setPanels(
            panelTanks.map((t, idx) => ({
              id: t.id,
              name: t.name,
              color: TANK_PALETTES[t.color]?.body ?? '#D93829',
              score: t.score,
              alive: t.alive,
              disabled: Boolean(t.disabled),
              rect: rects[idx],
            }))
          );
        }

        renderer.setScissorTest(true);
        const maze = world.maze;
        const mazeCenterX = maze.width / 2;
        const mazeCenterZ = maze.height / 2;

        for (let i = 0; i < rects.length; i += 1) {
          const r = rects[i];
          const tank = panelTanks[i];
          let cam = cameras.get(tank.id);
          if (!cam) {
            cam = new THREE.PerspectiveCamera(62, 1, 2, 1600);
            cameras.set(tank.id, cam);
          }

          const vpX = Math.floor(r.glX * viewW);
          const vpY = Math.floor(r.glY * viewH);
          const vpW = Math.max(1, Math.ceil(r.glW * viewW));
          const vpH = Math.max(1, Math.ceil(r.glH * viewH));

          cam.aspect = vpW / vpH;
          cam.updateProjectionMatrix();

          if (tank.alive) {
            const pose = computeCameraPose3D(maze, tank);
            camPos.set(pose.camX, pose.camZ, pose.camY);
            camLook.set(pose.lookX, pose.lookZ, pose.lookY);
            cam.position.copy(camPos);
            cam.up.copy(upVec);
            cam.lookAt(camLook);
          } else {
            // Smooth elevated overview of the arena while knocked out
            const orbit = nowMs * 0.00035 + i * 1.5;
            cam.position.set(
              mazeCenterX + Math.cos(orbit) * Math.max(maze.width, maze.height) * 0.55,
              260,
              mazeCenterZ + Math.sin(orbit) * Math.max(maze.width, maze.height) * 0.55
            );
            cam.up.copy(upVec);
            cam.lookAt(mazeCenterX, 18, mazeCenterZ);
          }

          renderer.setViewport(vpX, vpY, vpW, vpH);
          renderer.setScissor(vpX, vpY, vpW, vpH);
          renderer.render(scene, cam);
        }

        renderer.setScissorTest(false);
      }

      scheduleNext();
    };

    scheduleNext();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      window.removeEventListener('resize', handleResize);
      ro?.disconnect();

      if (terrainGroup) {
        scene.remove(terrainGroup);
        disposeObjectTree(terrainGroup);
      }
      for (const rig of tankRigs.values()) {
        scene.remove(rig.root);
        disposeObjectTree(rig.root);
      }
      tankRigs.clear();
      cameras.clear();

      for (const tr of tracers) {
        (tr.beam.material as THREE.Material).dispose();
        (tr.impact.material as THREE.Material).dispose();
      }
      for (const b of bursts) {
        (b.mesh.material as THREE.Material).dispose();
      }
      tracerGeo.dispose();
      impactGeo.dispose();
      burstGeo.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [worldRef, eventQueueRef, snapshotBufferRef]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#DCE4EB]">
      {/* Dedicated empty Three.js WebGL mount isolated from React DOM overlays */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Lightweight per-panel borders, player badge & aiming reticle (no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-0 z-10">
        {panels.map((p) => (
          <div
            key={p.id}
            className="absolute box-border border border-[#1C2026]/55"
            style={{
              left: `${p.rect.leftPct}%`,
              top: `${p.rect.topPct}%`,
              width: `${p.rect.widthPct}%`,
              height: `${p.rect.heightPct}%`,
            }}
          >
            {/* Compact player badge tucked at bottom-left of panel so top global HUD never collides */}
            <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded-xl bg-[#1C2026]/78 px-2.5 py-1 text-white shadow-sm">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: p.color }}
              />
              <span className="max-w-[110px] truncate text-xs font-bold">
                {p.name}
              </span>
              <span className="font-mono-tabular text-xs font-bold text-[#FDE68A]">
                {p.score}
              </span>
              {!p.alive && (
                <span className="text-[10px] font-bold uppercase text-[#FCA5A5]">
                  Hạ
                </span>
              )}
            </div>

            {/* Subtle center crosshair reticle aligned with barrel aim ray */}
            {p.alive && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                <div className="relative h-5 w-5 opacity-80">
                  <span className="absolute top-1/2 left-0 h-[2px] w-1.5 -translate-y-1/2 bg-white shadow-[0_0_2px_rgba(0,0,0,0.8)]" />
                  <span className="absolute top-1/2 right-0 h-[2px] w-1.5 -translate-y-1/2 bg-white shadow-[0_0_2px_rgba(0,0,0,0.8)]" />
                  <span className="absolute top-0 left-1/2 h-1.5 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_2px_rgba(0,0,0,0.8)]" />
                  <span className="absolute bottom-0 left-1/2 h-1.5 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_2px_rgba(0,0,0,0.8)]" />
                  <span className="absolute top-1/2 left-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FDE68A]" />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
