export type CarBodyShape =
  | 'hatch'
  | 'coupe'
  | 'muscle'
  | 'rally'
  | 'roadster'
  | 'gt'
  | 'supercar'
  | 'prototype'
  | 'formula';

export type EngineCharacter =
  | 'inline4'
  | 'turbo4'
  | 'v6'
  | 'v8'
  | 'v10'
  | 'v12'
  | 'hybrid';

export interface CarSpec {
  id: string;
  tier: number; // 1 to 15
  name: string;
  category: string;
  description: string;
  price: number; // 0 for starter car
  topSpeedKmh: number;
  accelerationStat: number;
  handlingStat: number;
  nitroStat: number;
  accelFactor: number;
  gripFactor: number;
  nitroMultiplier: number;
  nitroDurationSec: number;
  gears: number;
  engineCharacter: EngineCharacter;
  basePitchHz: number;
  bodyShape: CarBodyShape;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  hasSpoiler: boolean;
  spoilerSize: 'none' | 'lip' | 'wing' | 'gt-wing' | 'f1-wing';
}

export type TrackBiome = 'coast' | 'canyon' | 'alpine' | 'metropolis';
export type WeatherType = 'clear' | 'sunset' | 'rain' | 'snow' | 'night';

export interface TrackSection {
  lengthSegments: number;
  curve: number;
  hill: number;
  label?: string;
}

export interface TrackDefinition {
  id: string;
  name: string;
  location: string;
  biome: TrackBiome;
  imageUrl: string;
  difficultyLabel: string;
  description: string;
  skyTop: string;
  skyBottom: string;
  horizonColor: string;
  groundLight: string;
  groundDark: string;
  roadLight: string;
  roadDark: string;
  rumbleLight: string;
  rumbleDark: string;
  laneColor: string;
  fogColor: string;
  propTypes: ('palm' | 'pine' | 'cactus' | 'rock' | 'tower' | 'lamp' | 'billboard' | 'grandstand')[];
  sections: TrackSection[];
}

export interface LevelDefinition {
  levelNumber: number; // 1..20
  id: string;
  name: string;
  division: 'Rookie Series' | 'Clubsport Cup' | 'Grand Tour' | 'Pro Championship';
  biome: TrackBiome;
  weather: WeatherType;
  baseTrackId: string;
  recommendedTier: number;
  opponentBaseTier: number;
  aiAggression: number; // 0.90 .. 1.04
  distanceMeters: number;
  boostPadCount: number;
  description: string;
  sections: TrackSection[];
}

export interface RaceFinishEntry {
  id: string;
  name: string;
  isPlayer: boolean;
  carName: string;
  carTier: number;
  carColor: string;
  position: number;
  finishTimeSec: number;
  topSpeedReachedKmh: number;
}

export interface RaceResult {
  levelNumber: number;
  levelName: string;
  trackId: string;
  trackName: string;
  playerPosition: number; // 1..8
  starsEarned: number; // 3 for 1st, 2 for 2nd, 1 for 3rd, 0 otherwise
  coinsEarned: number; // 1200 for 1st, 800 for 2nd, 500 for 3rd, 0 otherwise
  unlockedNextLevel: number | null;
  finishTimeSec: number;
  topSpeedReachedKmh: number;
  overtakesCount: number;
  boostPadsHit: number;
  standings: RaceFinishEntry[];
}

export interface CareerSave {
  coins: number;
  ownedCarIds: string[];
  selectedCarId: string;
  selectedLevelNumber: number; // 1..20
  highestUnlockedLevel: number; // 1..20
  levelStars: Record<number, number>; // levelNumber -> 1..3 stars
  bestTimesByLevel: Record<number, number>; // levelNumber -> seconds
  racesCompleted: number;
  wins: number;
  podiums: number;
  soundMuted: boolean;
}
