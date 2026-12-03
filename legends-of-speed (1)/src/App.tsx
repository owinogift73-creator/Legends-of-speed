import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GarageView } from './components/GarageView';
import { PhaserRaceStage } from './components/PhaserRaceStage';
import { CARS, getCarById } from './data/cars';
import { buildTrackForLevel, getLevelByNumber } from './data/levels';
import { CareerSave, CarSpec, RaceResult } from './types/game';

const STORAGE_KEY = 'legends_of_speed_career_v2';
const LEGACY_STORAGE_KEYS = ['legends_of_speed_career_v1', 'apex_velocity_career_v1'];

const DEFAULT_SAVE: CareerSave = {
  coins: 0,
  ownedCarIds: [CARS[0].id],
  selectedCarId: CARS[0].id,
  selectedLevelNumber: 1,
  highestUnlockedLevel: 1,
  levelStars: {},
  bestTimesByLevel: {},
  racesCompleted: 0,
  wins: 0,
  podiums: 0,
  soundMuted: false,
};

function loadSave(): CareerSave {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const oldKey of LEGACY_STORAGE_KEYS) {
        const candidate = localStorage.getItem(oldKey);
        if (candidate) {
          raw = candidate;
          break;
        }
      }
    }
    if (!raw) return DEFAULT_SAVE;

    const parsed = JSON.parse(raw) as Partial<CareerSave>;
    const owned =
      Array.isArray(parsed.ownedCarIds) && parsed.ownedCarIds.length > 0
        ? parsed.ownedCarIds
        : [CARS[0].id];
    if (!owned.includes(CARS[0].id)) owned.unshift(CARS[0].id);

    const selectedCarId =
      parsed.selectedCarId && owned.includes(parsed.selectedCarId)
        ? parsed.selectedCarId
        : CARS[0].id;

    const highestUnlockedLevel =
      typeof parsed.highestUnlockedLevel === 'number'
        ? Math.min(20, Math.max(1, parsed.highestUnlockedLevel))
        : 1;

    const selectedLevelNumber =
      typeof parsed.selectedLevelNumber === 'number'
        ? Math.min(highestUnlockedLevel, Math.max(1, parsed.selectedLevelNumber))
        : 1;

    return {
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? parsed.coins : 0,
      ownedCarIds: owned,
      selectedCarId,
      selectedLevelNumber,
      highestUnlockedLevel,
      levelStars:
        parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      bestTimesByLevel:
        parsed.bestTimesByLevel && typeof parsed.bestTimesByLevel === 'object'
          ? parsed.bestTimesByLevel
          : {},
      racesCompleted: typeof parsed.racesCompleted === 'number' ? parsed.racesCompleted : 0,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      podiums: typeof parsed.podiums === 'number' ? parsed.podiums : 0,
      soundMuted: Boolean(parsed.soundMuted),
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

export default function App() {
  const [save, setSave] = useState<CareerSave>(() => loadSave());
  const [screen, setScreen] = useState<'garage' | 'racing'>('garage');

  useEffect(() => {
    void soundEngine.restoreCustomGarageTrack();
  }, []);

  useEffect(() => {
    soundEngine.setMuted(save.soundMuted);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }, [save]);

  useEffect(() => {
    if (screen !== 'garage') {
      soundEngine.stopGarageMusic();
      return;
    }

    soundEngine.startGarageMusic();

    const unlockAndPlay = () => {
      soundEngine.unlock();
      soundEngine.startGarageMusic();
    };

    window.addEventListener('pointerdown', unlockAndPlay, { passive: true });
    window.addEventListener('keydown', unlockAndPlay, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
      soundEngine.stopGarageMusic();
    };
  }, [screen]);

  const activeCar = getCarById(save.selectedCarId);
  const activeLevel = getLevelByNumber(save.selectedLevelNumber);
  const activeTrack = buildTrackForLevel(activeLevel);

  const handleToggleMute = useCallback(() => {
    setSave((prev) => ({ ...prev, soundMuted: !prev.soundMuted }));
  }, []);

  const handleSelectCar = useCallback((carId: string) => {
    setSave((prev) => {
      if (!prev.ownedCarIds.includes(carId)) return prev;
      return { ...prev, selectedCarId: carId };
    });
  }, []);

  const handleBuyCar = useCallback((car: CarSpec) => {
    setSave((prev) => {
      if (prev.ownedCarIds.includes(car.id) || prev.coins < car.price) {
        return prev;
      }
      return {
        ...prev,
        coins: prev.coins - car.price,
        ownedCarIds: [...prev.ownedCarIds, car.id],
        selectedCarId: car.id,
      };
    });
  }, []);

  const handleSelectLevel = useCallback((levelNumber: number) => {
    setSave((prev) => {
      if (levelNumber > prev.highestUnlockedLevel || levelNumber < 1 || levelNumber > 20) {
        return prev;
      }
      return { ...prev, selectedLevelNumber: levelNumber };
    });
  }, []);

  const handleRaceComplete = useCallback((result: RaceResult) => {
    setSave((prev) => {
      const prevStars = prev.levelStars[result.levelNumber] ?? 0;
      const nextStars = Math.max(prevStars, result.starsEarned);
      const updatedLevelStars =
        nextStars > 0
          ? { ...prev.levelStars, [result.levelNumber]: nextStars }
          : prev.levelStars;

      const prevBest = prev.bestTimesByLevel[result.levelNumber];
      const nextBest =
        typeof prevBest === 'number'
          ? Math.min(prevBest, result.finishTimeSec)
          : result.finishTimeSec;

      const unlockedLevel =
        result.playerPosition <= 3 && result.levelNumber < 20
          ? Math.max(prev.highestUnlockedLevel, result.levelNumber + 1)
          : prev.highestUnlockedLevel;

      return {
        ...prev,
        coins: prev.coins + result.coinsEarned,
        highestUnlockedLevel: unlockedLevel,
        levelStars: updatedLevelStars,
        bestTimesByLevel: {
          ...prev.bestTimesByLevel,
          [result.levelNumber]: nextBest,
        },
        racesCompleted: prev.racesCompleted + 1,
        wins: prev.wins + (result.playerPosition === 1 ? 1 : 0),
        podiums: prev.podiums + (result.playerPosition <= 3 ? 1 : 0),
      };
    });
  }, []);

  const handleNextLevel = useCallback((nextLevelNumber: number) => {
    setSave((prev) => ({
      ...prev,
      selectedLevelNumber: Math.min(20, Math.max(1, nextLevelNumber)),
    }));
  }, []);

  const handleResetCareer = useCallback(() => {
    setSave(DEFAULT_SAVE);
  }, []);

  if (screen === 'racing') {
    return (
      <PhaserRaceStage
        car={activeCar}
        track={activeTrack}
        level={activeLevel}
        muted={save.soundMuted}
        onToggleMute={handleToggleMute}
        onRaceComplete={handleRaceComplete}
        onNextLevel={handleNextLevel}
        onExitToGarage={() => setScreen('garage')}
        coinsBalance={save.coins}
      />
    );
  }

  return (
    <GarageView
      save={save}
      onSelectCar={handleSelectCar}
      onBuyCar={handleBuyCar}
      onSelectLevel={handleSelectLevel}
      onStartRace={() => {
        soundEngine.unlock();
        soundEngine.stopGarageMusic();
        soundEngine.playUiClick();
        setScreen('racing');
      }}
      onToggleMute={handleToggleMute}
      onResetCareer={handleResetCareer}
    />
  );
}
