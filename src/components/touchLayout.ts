export type TouchLayoutMode =
  | 'solo'
  | 'side-stack'
  | 'bottom-pair'
  | 'corners-side'
  | 'corners-band';

export interface TouchCanvasInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface MultiplayerTouchLayout {
  mode: TouchLayoutMode;
  joyRing: number;
  hitPad: number;
  knobSize: number;
  fireSize: number;
  gap: number;
  edgeX: number;
  edgeY: number;
  canvasInsets: TouchCanvasInsets;
}

const DEFAULT_ARENA_ASPECT = 1.5; // Standard 12x8 maze aspect ratio

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function fitArenaArea(
  viewW: number,
  viewH: number,
  insets: TouchCanvasInsets,
  arenaAspect = DEFAULT_ARENA_ASPECT
): number {
  const availW = Math.max(120, viewW - insets.left - insets.right);
  const availH = Math.max(100, viewH - insets.top - insets.bottom);
  const scale = Math.min(availW / arenaAspect, availH);
  return scale * scale * arenaAspect;
}

/**
 * Computes balanced, non-overlapping joystick & fire-button geometry for 1–4 players
 * on the same device using the effective (post-rotation) landscape viewport size.
 */
export function computeMultiplayerTouchLayout(
  playerCount: number,
  rawW: number,
  rawH: number,
  arenaAspect = DEFAULT_ARENA_ASPECT
): MultiplayerTouchLayout {
  const viewW = Math.max(320, rawW);
  const viewH = Math.max(240, rawH);
  const count = clamp(Math.round(playerCount), 1, 4);
  const compactView = viewW < 720 || viewH < 460;
  const baseTop = compactView ? 44 : 58;
  const baseSide = compactView ? 8 : 16;
  const baseBottom = compactView ? 8 : 16;

  // 1-player: spacious classic bottom corners, no extra arena insets needed
  if (count === 1) {
    const minDim = Math.min(viewW, viewH);
    const joyRing = clamp(Math.round(minDim * 0.29), 104, 130);
    const fireSize = clamp(Math.round(joyRing * 0.66), 68, 84);
    return {
      mode: 'solo',
      joyRing,
      hitPad: 12,
      knobSize: clamp(Math.round(joyRing * 0.39), 42, 52),
      fireSize,
      gap: 10,
      edgeX: viewW >= 640 ? 14 : 8,
      edgeY: viewH >= 500 ? 14 : 8,
      canvasInsets: { top: 0, right: 0, bottom: 0, left: 0 },
    };
  }

  const ratio = viewW / viewH;

  // 2-player: compare side-gutter vertical stack vs horizontal bottom corners
  if (count === 2) {
    const edgeXSide = clamp(Math.round(viewW * 0.014), 8, 16);
    const edgeYSide = clamp(Math.round(viewH * 0.025), 8, 16);
    const gapSide = clamp(Math.round(viewH * 0.03), 10, 18);
    // Keep Fire button comfortably below the top Pause bar
    const usableSideH = viewH - baseTop - edgeYSide;
    const maxRingFromH = Math.floor((usableSideH - gapSide - 12) / 1.62);
    const maxRingFromW = Math.floor(viewW * 0.155);
    const joySide = clamp(Math.min(maxRingFromH, maxRingFromW), 84, 128);
    const fireSide = clamp(Math.round(joySide * 0.6), 52, 76);
    const sideReserve = edgeXSide + joySide + 8;
    const sideInsets: TouchCanvasInsets = {
      top: baseTop,
      right: sideReserve,
      bottom: baseBottom,
      left: sideReserve,
    };

    const edgeXBot = clamp(Math.round(viewW * 0.015), 8, 18);
    const edgeYBot = clamp(Math.round(viewH * 0.02), 8, 16);
    const gapBot = clamp(Math.round(viewW * 0.01), 6, 12);
    const maxRingBotW = Math.floor(((viewW - 44) / 2 - edgeXBot - gapBot) / 1.62);
    const maxRingBotH = Math.floor(viewH * 0.25);
    const joyBot = clamp(Math.min(maxRingBotW, maxRingBotH), 82, 124);
    const fireBot = clamp(Math.round(joyBot * 0.6), 50, 74);
    const bottomReserve = edgeYBot + joyBot + 8;
    const botInsets: TouchCanvasInsets = {
      top: baseTop,
      right: baseSide,
      bottom: bottomReserve,
      left: baseSide,
    };

    const sideArea = fitArenaArea(viewW, viewH, sideInsets, arenaAspect);
    const botArea = fitArenaArea(viewW, viewH, botInsets, arenaAspect);
    const pickSide = sideArea >= botArea || ratio >= 1.55;

    if (pickSide) {
      return {
        mode: 'side-stack',
        joyRing: joySide,
        hitPad: compactView ? 8 : 10,
        knobSize: clamp(Math.round(joySide * 0.4), 34, 50),
        fireSize: fireSide,
        gap: gapSide,
        edgeX: edgeXSide,
        edgeY: edgeYSide,
        canvasInsets: sideInsets,
      };
    }

    return {
      mode: 'bottom-pair',
      joyRing: joyBot,
      hitPad: compactView ? 8 : 10,
      knobSize: clamp(Math.round(joyBot * 0.4), 34, 48),
      fireSize: fireBot,
      gap: gapBot,
      edgeX: edgeXBot,
      edgeY: edgeYBot,
      canvasInsets: botInsets,
    };
  }

  // 3 & 4 players: compare vertical side-gutter corner stacks vs horizontal top/bottom bands
  const isFour = count >= 4;
  const edgeXSide = clamp(Math.round(viewW * 0.012), 6, 14);
  const edgeYSide = clamp(Math.round(viewH * 0.018), 6, 12);
  const gapSide = clamp(Math.round(viewH * 0.018), 6, 12);
  const midGap = clamp(Math.round(viewH * 0.075), 24, 56);
  const perPlayerH = (viewH - edgeYSide * 2 - midGap) / 2;
  const maxRingSideH = Math.floor((perPlayerH - gapSide) / 1.56);
  const maxRingSideW = Math.floor(viewW * (isFour ? 0.14 : 0.148));
  const joySide = clamp(Math.min(maxRingSideH, maxRingSideW), 72, 118);
  const fireSide = clamp(Math.round(joySide * 0.56), 44, 66);
  const sideReserve = edgeXSide + joySide + 8;
  const sideInsets: TouchCanvasInsets = {
    top: baseTop,
    right: sideReserve,
    bottom: baseBottom,
    left: sideReserve,
  };

  // Horizontal top & bottom bands (ideal for 4:3 tablets or taller windows)
  const edgeXBand = clamp(Math.round(viewW * 0.014), 8, 16);
  const edgeYBand = clamp(Math.round(viewH * 0.016), 6, 14);
  const gapBand = clamp(Math.round(viewW * 0.01), 6, 12);
  const centerTopPad = 52; // Room for centered Pause button between P3 & P4
  const maxRingBandW = Math.floor(((viewW - centerTopPad) / 2 - edgeXBand - gapBand) / 1.58);
  const maxRingBandH = Math.floor(viewH * 0.185);
  const joyBand = clamp(Math.min(maxRingBandW, maxRingBandH), 74, 114);
  const fireBand = clamp(Math.round(joyBand * 0.58), 46, 68);
  const bandReserve = edgeYBand + joyBand + 8;
  const bandInsets: TouchCanvasInsets = {
    top: Math.max(baseTop, bandReserve),
    right: baseSide,
    bottom: bandReserve,
    left: baseSide,
  };

  const sideArea = fitArenaArea(viewW, viewH, sideInsets, arenaAspect);
  const bandArea = fitArenaArea(viewW, viewH, bandInsets, arenaAspect);
  // Prefer side stacks on wide phones/16:9 screens so the full arena height stays huge
  const pickSide = sideArea >= bandArea || ratio >= 1.52;

  if (pickSide) {
    return {
      mode: 'corners-side',
      joyRing: joySide,
      hitPad: compactView ? 6 : 8,
      knobSize: clamp(Math.round(joySide * 0.41), 30, 46),
      fireSize: fireSide,
      gap: gapSide,
      edgeX: edgeXSide,
      edgeY: edgeYSide,
      canvasInsets: sideInsets,
    };
  }

  return {
    mode: 'corners-band',
    joyRing: joyBand,
    hitPad: compactView ? 6 : 8,
    knobSize: clamp(Math.round(joyBand * 0.41), 30, 44),
    fireSize: fireBand,
    gap: gapBand,
    edgeX: edgeXBand,
    edgeY: edgeYBand,
    canvasInsets: bandInsets,
  };
}
