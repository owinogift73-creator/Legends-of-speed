import { CARS, RIVAL_DRIVERS } from '../data/cars';
import { CarSpec, LevelDefinition, TrackDefinition } from '../types/game';

export const VISUAL_SEG_LEN = 200;
export const VISUAL_ROAD_WIDTH = 2000;
export const CAMERA_HEIGHT = 1000;
export const CAMERA_DEPTH = 0.84;
export const CAMERA_LAG_Z = 960;
export const DRAW_DISTANCE = 220;
export const APPROACH_SEGMENTS = 14;

export interface RoadPoint {
  world: { x: number; y: number; z: number };
  camera: { x: number; y: number; z: number };
  screen: { x: number; y: number; w: number; scale: number };
}

export interface RoadProp {
  type:
    | 'palm'
    | 'pine'
    | 'cactus'
    | 'rock'
    | 'tower'
    | 'lamp'
    | 'billboard'
    | 'grandstand'
    | 'chevron-left'
    | 'chevron-right'
    | 'finish-gantry'
    | 'dist-500'
    | 'dist-250'
    | 'dist-100';
  offset: number;
  scale: number;
  variant: number;
}

export interface BoostPad {
  laneX: number;
  halfWidth: number;
}

export interface RoadSegment {
  index: number;
  p1: RoadPoint;
  p2: RoadPoint;
  curve: number;
  isFinishLine?: boolean;
  isStartGrid?: boolean;
  boostPad?: BoostPad;
  hasGuardrailLeft?: boolean;
  hasGuardrailRight?: boolean;
  color: {
    road: string;
    grass: string;
    rumble: string;
    lane?: string;
    edgeLine: string;
  };
  props: RoadProp[];
  clip: number;
}

export interface OpponentState {
  id: string;
  name: string;
  car: CarSpec;
  color: string;
  accentColor: string;
  z: number;
  x: number;
  targetX: number;
  speedZ: number;
  paceFactor: number;
  finished: boolean;
  finishTimeSec: number;
  topSpeedKmh: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface MinimapPoint {
  x: number;
  y: number;
}

export interface BuiltTrack {
  segments: RoadSegment[];
  startVisualZ: number;
  finishVisualZ: number;
  raceVisualSpan: number;
  targetMeters: number;
  metersPerVisualZ: number;
  minimapPoints: MinimapPoint[];
}

function easeIn(a: number, b: number, p: number): number {
  return a + (b - a) * Math.pow(p, 2);
}

function easeInOut(a: number, b: number, p: number): number {
  return a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);
}

export function buildTrack(
  track: TrackDefinition,
  playerTier: number,
  level?: LevelDefinition
): BuiltTrack {
  const segments: RoadSegment[] = [];
  const targetMeters = level ? level.distanceMeters : 1950 + (playerTier - 1) * 165;
  let currentY = 0;

  const addSegment = (
    curve: number,
    nextY: number,
    opts?: { isStartGrid?: boolean; isFinishLine?: boolean }
  ) => {
    const index = segments.length;
    const isEvenBlock = Math.floor(index / 3) % 2 === 0;
    segments.push({
      index,
      p1: {
        world: { x: 0, y: currentY, z: index * VISUAL_SEG_LEN },
        camera: { x: 0, y: 0, z: 0 },
        screen: { x: 0, y: 0, w: 0, scale: 0 },
      },
      p2: {
        world: { x: 0, y: nextY, z: (index + 1) * VISUAL_SEG_LEN },
        camera: { x: 0, y: 0, z: 0 },
        screen: { x: 0, y: 0, w: 0, scale: 0 },
      },
      curve,
      isStartGrid: opts?.isStartGrid,
      isFinishLine: opts?.isFinishLine,
      hasGuardrailLeft: curve > 1.7,
      hasGuardrailRight: curve < -1.7,
      color: {
        road: isEvenBlock ? track.roadLight : track.roadDark,
        grass: isEvenBlock ? track.groundLight : track.groundDark,
        rumble: isEvenBlock ? track.rumbleLight : track.rumbleDark,
        lane: isEvenBlock ? track.laneColor : undefined,
        edgeLine: 'rgba(248, 250, 252, 0.72)',
      },
      props: [],
      clip: 99999,
    });
    currentY = nextY;
  };

  for (let i = 0; i < APPROACH_SEGMENTS; i++) {
    addSegment(0, 0);
  }
  const startSegIndex = segments.length;

  for (let sIdx = 0; sIdx < track.sections.length; sIdx++) {
    const sec = track.sections[sIdx];
    const len = Math.round(sec.lengthSegments * 1.3);
    const enter = Math.max(6, Math.floor(len * 0.25));
    const hold = Math.max(8, Math.floor(len * 0.5));
    const exit = Math.max(6, len - enter - hold);

    const startY = currentY;
    const peakY = startY + sec.hill * 52;
    const totalLen = enter + hold + exit;

    for (let i = 0; i < enter; i++) {
      const p = i / enter;
      const c = easeIn(0, sec.curve, p);
      const y = easeInOut(startY, peakY, i / totalLen);
      addSegment(c, y, { isStartGrid: sIdx === 0 && i === 0 });
    }
    for (let i = 0; i < hold; i++) {
      const y = easeInOut(startY, peakY, (enter + i) / totalLen);
      addSegment(sec.curve, y);
    }
    for (let i = 0; i < exit; i++) {
      const p = i / exit;
      const c = easeInOut(sec.curve, 0, p);
      const y = easeInOut(startY, peakY, (enter + hold + i) / totalLen);
      addSegment(c, y);
    }
  }

  const finishSegIndex = segments.length - 18;
  segments[finishSegIndex].isFinishLine = true;
  segments[finishSegIndex + 1].isFinishLine = true;

  for (let i = 0; i < 65; i++) {
    addSegment(0, currentY);
  }

  for (let i = 4; i < segments.length - 8; i++) {
    const seg = segments[i];

    if (i === startSegIndex + 2) {
      seg.props.push({ type: 'finish-gantry', offset: 0, scale: 1, variant: 0 });
    }
    if (i === finishSegIndex) {
      seg.props.push({ type: 'finish-gantry', offset: 0, scale: 1, variant: 1 });
    }
    if (i >= startSegIndex - 4 && i <= startSegIndex + 14 && i % 5 === 0) {
      seg.props.push({ type: 'grandstand', offset: -1.78, scale: 1, variant: 0 });
      seg.props.push({ type: 'grandstand', offset: 1.78, scale: 1, variant: 1 });
    }
    if (Math.abs(i - finishSegIndex) < 16 && i % 5 === 0) {
      seg.props.push({ type: 'grandstand', offset: -1.8, scale: 1, variant: 0 });
      seg.props.push({ type: 'grandstand', offset: 1.8, scale: 1, variant: 1 });
    }

    if (Math.abs(seg.curve) > 2.2 && i % 8 === 0) {
      if (seg.curve > 0) {
        seg.props.push({ type: 'chevron-right', offset: -1.26, scale: 1, variant: 0 });
      } else {
        seg.props.push({ type: 'chevron-left', offset: 1.26, scale: 1, variant: 0 });
      }
    }

    if (track.biome === 'coast') {
      if (i % 5 === 0) {
        seg.props.push({ type: 'palm', offset: -1.42 - (i % 3) * 0.25, scale: 1.0, variant: i % 3 });
        seg.props.push({ type: 'palm', offset: 1.42 + ((i + 1) % 3) * 0.25, scale: 1.08, variant: (i + 1) % 3 });
      }
      if (i % 26 === 10) {
        seg.props.push({ type: 'billboard', offset: i % 52 === 10 ? -1.46 : 1.46, scale: 1, variant: i % 4 });
      }
    } else if (track.biome === 'canyon') {
      if (i % 6 === 0) {
        seg.props.push({ type: 'cactus', offset: -1.38 - (i % 4) * 0.26, scale: 0.95, variant: i % 2 });
        seg.props.push({ type: 'cactus', offset: 1.38 + ((i + 2) % 4) * 0.26, scale: 1.05, variant: (i + 1) % 2 });
      }
      if (i % 12 === 4) {
        seg.props.push({ type: 'rock', offset: i % 24 === 4 ? -1.85 : 1.85, scale: 1.35, variant: i % 3 });
      }
      if (i % 30 === 12) {
        seg.props.push({ type: 'billboard', offset: 1.42, scale: 1, variant: i % 4 });
      }
    } else if (track.biome === 'alpine') {
      if (i % 4 === 0) {
        seg.props.push({ type: 'pine', offset: -1.36 - (i % 4) * 0.22, scale: 1.05, variant: i % 3 });
        seg.props.push({ type: 'pine', offset: 1.36 + ((i + 2) % 4) * 0.22, scale: 1.12, variant: (i + 1) % 3 });
      }
      if (i % 16 === 5) {
        seg.props.push({ type: 'rock', offset: i % 32 === 5 ? -1.72 : 1.72, scale: 1.12, variant: i % 3 });
      }
    } else if (track.biome === 'metropolis') {
      if (i % 7 === 0) {
        seg.props.push({ type: 'lamp', offset: -1.16, scale: 1, variant: 0 });
        seg.props.push({ type: 'lamp', offset: 1.16, scale: 1, variant: 1 });
      }
      if (i % 10 === 3) {
        seg.props.push({ type: 'tower', offset: -1.9 - (i % 3) * 0.38, scale: 1.2 + (i % 3) * 0.24, variant: i % 4 });
        seg.props.push({ type: 'tower', offset: 1.9 + ((i + 1) % 3) * 0.38, scale: 1.2 + ((i + 1) % 3) * 0.24, variant: (i + 2) % 4 });
      }
      if (i % 26 === 8) {
        seg.props.push({ type: 'billboard', offset: i % 52 === 8 ? -1.45 : 1.45, scale: 1, variant: i % 4 });
      }
    }
  }

  const startVisualZ = startSegIndex * VISUAL_SEG_LEN;
  const finishVisualZ = finishSegIndex * VISUAL_SEG_LEN;
  const raceVisualSpan = finishVisualZ - startVisualZ;
  const metersPerVisualZ = targetMeters / raceVisualSpan;

  const boostCount = level ? level.boostPadCount : 3;
  const laneChoices = [-0.45, 0.45, 0, -0.35, 0.35];
  for (let b = 0; b < boostCount; b++) {
    const frac = 0.14 + (b / Math.max(1, boostCount)) * 0.74;
    const segIdx = Math.floor(startSegIndex + frac * (finishSegIndex - startSegIndex));
    const laneX = laneChoices[(b + (level?.levelNumber ?? 1)) % laneChoices.length];
    for (let k = 0; k < 3; k++) {
      if (segments[segIdx + k]) {
        segments[segIdx + k].boostPad = { laneX, halfWidth: 0.24 };
      }
    }
  }

  const markers: { meters: number; type: 'dist-500' | 'dist-250' | 'dist-100' }[] = [
    { meters: 500, type: 'dist-500' },
    { meters: 250, type: 'dist-250' },
    { meters: 100, type: 'dist-100' },
  ];
  for (const m of markers) {
    const markerZ = finishVisualZ - m.meters / metersPerVisualZ;
    const idx = Math.floor(markerZ / VISUAL_SEG_LEN);
    if (segments[idx]) {
      segments[idx].props.push({ type: m.type, offset: 1.24, scale: 1, variant: 0 });
    }
  }

  const rawPts: MinimapPoint[] = [];
  let mx = 0;
  let my = 0;
  let angle = -Math.PI / 2;
  for (let i = startSegIndex; i <= finishSegIndex; i += 4) {
    const seg = segments[i];
    angle += seg.curve * 0.022;
    mx += Math.cos(angle) * 4;
    my += Math.sin(angle) * 4;
    rawPts.push({ x: mx, y: my });
  }

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const pt of rawPts) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const padX = (span - (maxX - minX)) / 2;
  const padY = (span - (maxY - minY)) / 2;
  const minimapPoints = rawPts.map((pt) => ({
    x: (pt.x - minX + padX) / span,
    y: (pt.y - minY + padY) / span,
  }));

  return {
    segments,
    startVisualZ,
    finishVisualZ,
    raceVisualSpan,
    targetMeters,
    metersPerVisualZ,
    minimapPoints,
  };
}

export function createScaledOpponents(
  playerTier: number,
  startVisualZ: number,
  raceVisualSpan: number,
  level?: LevelDefinition
): OpponentState[] {
  const tierOffsets = [-2, -1, -1, 0, 0, 0, 1];
  const paceProfile = [0.85, 0.875, 0.9, 0.925, 0.945, 0.965, 0.982];
  const lanes = [-0.52, 0.48, -0.18, 0.56, -0.56, 0.15, -0.24];

  const levelBase = level ? level.opponentBaseTier : playerTier;
  const effectiveBaseTier =
    playerTier >= levelBase
      ? Math.round(levelBase + (playerTier - levelBase) * 0.35)
      : levelBase;

  const tierDeficit = Math.max(0, levelBase - playerTier);
  const upgradeAdvantage =
    playerTier >= levelBase
      ? Math.max(0.9, 1 - (playerTier - levelBase) * 0.017)
      : Math.min(1.075, 1.015 + tierDeficit * 0.012);
  const levelAggression = (level ? level.aiAggression : 0.96) * upgradeAdvantage;

  return RIVAL_DRIVERS.map((driver, idx) => {
    const rawTier = Math.max(1, Math.min(15, effectiveBaseTier + tierOffsets[idx]));
    const car = CARS[rawTier - 1];
    const startOffset = (idx + 1) * 3.6 * VISUAL_SEG_LEN + 160;

    return {
      id: `rival-${idx + 1}`,
      name: driver.name,
      car,
      color: driver.colorOffset,
      accentColor: car.accentColor,
      z: startVisualZ + Math.min(raceVisualSpan * 0.13, startOffset),
      x: lanes[idx],
      targetX: lanes[idx],
      speedZ: 0,
      paceFactor: paceProfile[idx] * levelAggression,
      finished: false,
      finishTimeSec: 0,
      topSpeedKmh: 0,
    };
  });
}

export function projectPoint(
  p: RoadPoint,
  cameraX: number,
  cameraY: number,
  cameraZ: number,
  width: number,
  height: number
): void {
  p.camera.x = p.world.x - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  const dz = Math.max(p.camera.z, 1);
  p.screen.scale = CAMERA_DEPTH / dz;
  p.screen.x = width / 2 + (p.screen.scale * p.camera.x * width) / 2;
  p.screen.y = height / 2 - (p.screen.scale * p.camera.y * height) / 2;
  p.screen.w = (p.screen.scale * VISUAL_ROAD_WIDTH * width) / 2;
}
