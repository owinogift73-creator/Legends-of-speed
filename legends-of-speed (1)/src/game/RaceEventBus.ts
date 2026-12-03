import Phaser from 'phaser';
import { CarSpec, LevelDefinition, RaceResult, TrackDefinition } from '../types/game';

export interface HudSnapshot {
  position: number;
  speedKmh: number;
  gear: number;
  rpmNorm: number;
  nitroPct: number;
  boosting: boolean;
  padBoosting: boolean;
  drafting: boolean;
  distanceRemainingM: number;
  totalDistanceM: number;
  progressPct: number;
  elapsedSec: number;
  countdownStep: number;
  countdownLabel: string | null;
  calloutBanner: string | null;
  racerMinimapNorms: { norm: number; isPlayer: boolean; color: string }[];
}

export interface TouchInputState {
  up?: boolean;
  down?: boolean;
  left?: boolean;
  right?: boolean;
  boost?: boolean;
}

export interface RaceSessionConfig {
  car: CarSpec;
  track: TrackDefinition;
  level: LevelDefinition;
  onHudUpdate: (hud: HudSnapshot) => void;
  onRaceFinish: (result: RaceResult) => void;
}

export function createRaceEventBus(): Phaser.Events.EventEmitter {
  return new Phaser.Events.EventEmitter();
}
