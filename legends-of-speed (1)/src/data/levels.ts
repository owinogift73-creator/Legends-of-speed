import { LevelDefinition, TrackBiome, TrackDefinition, TrackSection, WeatherType } from '../types/game';
import { TRACKS } from './tracks';

const LEVEL_METADATA: {
  name: string;
  biome: TrackBiome;
  weather: WeatherType;
  description: string;
  curveIntensity: number;
  hillIntensity: number;
  twistSeed: number;
}[] = [
  // Division 1: Rookie Series (Levels 1-5)
  {
    name: 'Amalfi Coastal Warmup',
    biome: 'coast',
    weather: 'clear',
    description: 'Wide seaside bends with steady sightlines and gentle elevation.',
    curveIntensity: 0.72,
    hillIntensity: 0.65,
    twistSeed: 1,
  },
  {
    name: 'Red Rock Foothills',
    biome: 'canyon',
    weather: 'sunset',
    description: 'Sandstone sweepers under low desert sun with early passing lanes.',
    curveIntensity: 0.78,
    hillIntensity: 0.72,
    twistSeed: 2,
  },
  {
    name: 'Alpine Valley Climb',
    biome: 'alpine',
    weather: 'clear',
    description: 'Mountain climbs linking pine-lined switchbacks and long straights.',
    curveIntensity: 0.84,
    hillIntensity: 0.8,
    twistSeed: 3,
  },
  {
    name: 'Bayfront Night Sprint',
    biome: 'metropolis',
    weather: 'night',
    description: 'Floodlit harbor expressway with sweeping S-curves.',
    curveIntensity: 0.88,
    hillIntensity: 0.75,
    twistSeed: 4,
  },
  {
    name: 'Positano Coastal Final',
    biome: 'coast',
    weather: 'sunset',
    description: 'Sunset cliffside run featuring double-apex bends into the harbor.',
    curveIntensity: 0.94,
    hillIntensity: 0.85,
    twistSeed: 5,
  },

  // Division 2: Clubsport Cup (Levels 6-10)
  {
    name: 'Gorge Monsoon Run',
    biome: 'coast',
    weather: 'rain',
    description: 'Rain-soaked coastal tarmac with reduced cornering grip.',
    curveIntensity: 0.98,
    hillIntensity: 0.88,
    twistSeed: 6,
  },
  {
    name: 'Sandstone Switchback',
    biome: 'canyon',
    weather: 'clear',
    description: 'Technical desert canyon packing rapid left-right chicanes.',
    curveIntensity: 1.02,
    hillIntensity: 0.92,
    twistSeed: 7,
  },
  {
    name: 'Glacier Ridge Pass',
    biome: 'alpine',
    weather: 'snow',
    description: 'Snow flurries across steep mountain crests and tight hairpins.',
    curveIntensity: 1.06,
    hillIntensity: 1.0,
    twistSeed: 8,
  },
  {
    name: 'Ginza Midnight Express',
    biome: 'metropolis',
    weather: 'rain',
    description: 'Wet elevated highway threading through downtown towers.',
    curveIntensity: 1.1,
    hillIntensity: 0.9,
    twistSeed: 9,
  },
  {
    name: 'Mesa Cup Showdown',
    biome: 'canyon',
    weather: 'sunset',
    description: 'Division 2 decider with fast desert straightaways and turbo strips.',
    curveIntensity: 1.14,
    hillIntensity: 1.02,
    twistSeed: 10,
  },

  // Division 3: Grand Tour (Levels 11-15)
  {
    name: 'Capri High-Speed Sweep',
    biome: 'coast',
    weather: 'clear',
    description: 'Fast coastal curves demanding late braking and clean exits.',
    curveIntensity: 1.16,
    hillIntensity: 1.04,
    twistSeed: 11,
  },
  {
    name: 'Stelvio Blizzard Ascent',
    biome: 'alpine',
    weather: 'snow',
    description: 'Steep alpine hairpins climbing through drifting snow.',
    curveIntensity: 1.2,
    hillIntensity: 1.12,
    twistSeed: 12,
  },
  {
    name: 'Rattlesnake Canyon Dash',
    biome: 'canyon',
    weather: 'sunset',
    description: 'Tight desert walls and back-to-back switchbacks at high speed.',
    curveIntensity: 1.24,
    hillIntensity: 1.08,
    twistSeed: 13,
  },
  {
    name: 'Shuto Rain Loop',
    biome: 'metropolis',
    weather: 'rain',
    description: 'Heavy midnight downpour across Tokyo Bay overpass ramps.',
    curveIntensity: 1.26,
    hillIntensity: 1.05,
    twistSeed: 14,
  },
  {
    name: 'Grand Tour Summit',
    biome: 'alpine',
    weather: 'sunset',
    description: 'Division 3 mountain finale against V10 and V12 supercar pace.',
    curveIntensity: 1.3,
    hillIntensity: 1.15,
    twistSeed: 15,
  },

  // Division 4: Pro Championship (Levels 16-20)
  {
    name: 'Amalfi Coastal Storm',
    biome: 'coast',
    weather: 'rain',
    description: 'Wet cliffside storm run built for high-downforce exotics.',
    curveIntensity: 1.32,
    hillIntensity: 1.12,
    twistSeed: 16,
  },
  {
    name: 'Red Arch Prototype Run',
    biome: 'canyon',
    weather: 'clear',
    description: '360+ km/h canyon sprint with narrow braking zones.',
    curveIntensity: 1.35,
    hillIntensity: 1.16,
    twistSeed: 17,
  },
  {
    name: 'Shuto Bay Night Run',
    biome: 'metropolis',
    weather: 'night',
    description: 'Midnight skyline expressway against factory GT1 and prototype pace.',
    curveIntensity: 1.38,
    hillIntensity: 1.14,
    twistSeed: 18,
  },
  {
    name: 'Matterhorn Ice Gauntlet',
    biome: 'alpine',
    weather: 'snow',
    description: 'Sub-zero mountain hairpins testing maximum grip and nitro timing.',
    curveIntensity: 1.4,
    hillIntensity: 1.2,
    twistSeed: 19,
  },
  {
    name: 'Tokyo Bay Finale',
    biome: 'metropolis',
    weather: 'night',
    description: '20th and final championship stage under midnight floodlights.',
    curveIntensity: 1.42,
    hillIntensity: 1.22,
    twistSeed: 20,
  },
];

function generateMeanderSections(
  baseSections: TrackSection[],
  curveIntensity: number,
  hillIntensity: number,
  seed: number
): TrackSection[] {
  return baseSections.map((sec, idx) => {
    if (idx === 0 || idx === baseSections.length - 1) {
      return { ...sec };
    }
    const flip = (seed + idx) % 3 === 0 ? -1 : 1;
    const wave = 0.88 + ((seed * 7 + idx * 13) % 25) / 100;
    return {
      lengthSegments: sec.lengthSegments,
      curve: Number((sec.curve * curveIntensity * flip * wave).toFixed(2)),
      hill: Math.round(sec.hill * hillIntensity * (idx % 2 === 0 ? 1 : 0.85)),
      label: sec.label,
    };
  });
}

function getDivision(levelNum: number): LevelDefinition['division'] {
  if (levelNum <= 5) return 'Rookie Series';
  if (levelNum <= 10) return 'Clubsport Cup';
  if (levelNum <= 15) return 'Grand Tour';
  return 'Pro Championship';
}

export const LEVELS: LevelDefinition[] = LEVEL_METADATA.map((meta, idx) => {
  const levelNumber = idx + 1;
  const baseTrack = TRACKS.find((t) => t.biome === meta.biome) ?? TRACKS[0];
  const recommendedTier = Math.min(15, Math.max(1, Math.ceil((levelNumber * 15) / 20)));
  const opponentBaseTier = Math.min(15, Math.max(1, Math.round(1 + ((levelNumber - 1) * 14) / 19)));
  const aiAggression = Number((0.91 + (levelNumber - 1) * 0.0068).toFixed(3));
  const distanceMeters = 1950 + (levelNumber - 1) * 125;

  return {
    levelNumber,
    id: `level-${String(levelNumber).padStart(2, '0')}`,
    name: meta.name,
    division: getDivision(levelNumber),
    biome: meta.biome,
    weather: meta.weather,
    baseTrackId: baseTrack.id,
    recommendedTier,
    opponentBaseTier,
    aiAggression,
    distanceMeters,
    boostPadCount: Math.min(7, 2 + Math.floor(levelNumber / 3)),
    description: meta.description,
    sections: generateMeanderSections(
      baseTrack.sections,
      meta.curveIntensity,
      meta.hillIntensity,
      meta.twistSeed
    ),
  };
});

export function getLevelByNumber(levelNumber: number): LevelDefinition {
  return LEVELS.find((l) => l.levelNumber === levelNumber) ?? LEVELS[0];
}

export function buildTrackForLevel(level: LevelDefinition): TrackDefinition {
  const base = TRACKS.find((t) => t.id === level.baseTrackId) ?? TRACKS[0];

  let skyTop = base.skyTop;
  let skyBottom = base.skyBottom;
  let horizonColor = base.horizonColor;
  let roadLight = base.roadLight;
  let roadDark = base.roadDark;
  let fogColor = base.fogColor;

  if (level.weather === 'sunset') {
    skyTop = '#31102F';
    skyBottom = '#FB923C';
    horizonColor = '#7C2D12';
    fogColor = 'rgba(251, 146, 60, 0.25)';
  } else if (level.weather === 'rain') {
    skyTop = '#0F172A';
    skyBottom = '#475569';
    horizonColor = '#1E293B';
    roadLight = '#1E293B';
    roadDark = '#0F172A';
    fogColor = 'rgba(100, 116, 139, 0.34)';
  } else if (level.weather === 'snow') {
    skyTop = '#334155';
    skyBottom = '#CBD5E1';
    horizonColor = '#475569';
    fogColor = 'rgba(226, 232, 240, 0.34)';
  } else if (level.weather === 'night') {
    skyTop = '#020617';
    skyBottom = '#1E1B4B';
    horizonColor = '#0F172A';
    roadLight = '#27272A';
    roadDark = '#18181B';
    fogColor = 'rgba(15, 23, 42, 0.45)';
  }

  return {
    ...base,
    name: level.name,
    skyTop,
    skyBottom,
    horizonColor,
    roadLight,
    roadDark,
    fogColor,
    sections: level.sections,
  };
}
