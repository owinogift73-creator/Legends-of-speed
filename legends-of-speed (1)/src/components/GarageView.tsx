import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Lock,
  Music,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CARS } from '../data/cars';
import { LEVELS } from '../data/levels';
import { TRACKS } from '../data/tracks';
import { buildTrack } from '../game/trackBuilder';
import { CareerSave, CarSpec, LevelDefinition } from '../types/game';
import { CarIllustration } from './CarIllustration';

interface GarageViewProps {
  save: CareerSave;
  onSelectCar: (carId: string) => void;
  onBuyCar: (car: CarSpec) => void;
  onSelectLevel: (levelNumber: number) => void;
  onStartRace: () => void;
  onToggleMute: () => void;
  onResetCareer: () => void;
}

type HubTab = 'showroom' | 'stages' | 'dealership' | 'records';
type CarFilter = 'all' | 'owned' | 'locked';
type DivisionFilter = 'all' | LevelDefinition['division'];

function formatWeather(w: LevelDefinition['weather']): string {
  switch (w) {
    case 'clear':
      return 'Clear Day';
    case 'sunset':
      return 'Sunset';
    case 'rain':
      return 'Wet Rain';
    case 'snow':
      return 'Alpine Snow';
    case 'night':
      return 'Night';
  }
}

export const GarageView: React.FC<GarageViewProps> = ({
  save,
  onSelectCar,
  onBuyCar,
  onSelectLevel,
  onStartRace,
  onToggleMute,
  onResetCareer,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('showroom');
  const [inspectedCarId, setInspectedCarId] = useState<string>(save.selectedCarId);
  const [carFilter, setCarFilter] = useState<CarFilter>('all');
  const [divisionFilter, setDivisionFilter] = useState<DivisionFilter>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const [musicInfo, setMusicInfo] = useState(() => soundEngine.getGarageMusicInfo());
  const [audioError, setAudioError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMusicInfo(soundEngine.getGarageMusicInfo());
    return soundEngine.subscribeMusicState(() => {
      setMusicInfo(soundEngine.getGarageMusicInfo());
    });
  }, []);

  const handleAudioFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const looksLikeAudio =
      file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name);
    if (!looksLikeAudio) {
      setAudioError('Please choose an MP3, WAV, OGG, or M4A audio file.');
      return;
    }
    setAudioError(null);
    try {
      soundEngine.unlock();
      await soundEngine.setCustomGarageTrack(file);
    } catch {
      setAudioError('Could not load that audio file.');
    }
  };

  const equippedCar = useMemo(
    () => CARS.find((c) => c.id === save.selectedCarId) ?? CARS[0],
    [save.selectedCarId]
  );

  const inspectedCar = useMemo(
    () => CARS.find((c) => c.id === inspectedCarId) ?? equippedCar,
    [inspectedCarId, equippedCar]
  );

  const inspectedIndex = useMemo(
    () => CARS.findIndex((c) => c.id === inspectedCar.id),
    [inspectedCar.id]
  );

  const selectedLevel = useMemo(
    () => LEVELS.find((l) => l.levelNumber === save.selectedLevelNumber) ?? LEVELS[0],
    [save.selectedLevelNumber]
  );

  const levelPreviews = useMemo(() => {
    const map = new Map<number, { pathD: string; imageUrl: string }>();
    for (const lvl of LEVELS) {
      const baseTrack = TRACKS.find((t) => t.id === lvl.baseTrackId) ?? TRACKS[0];
      const built = buildTrack(baseTrack, lvl.recommendedTier, lvl);
      const pathD = built.minimapPoints
        .map(
          (pt, idx) =>
            `${idx === 0 ? 'M' : 'L'} ${(pt.x * 76 + 12).toFixed(1)} ${(pt.y * 76 + 12).toFixed(1)}`
        )
        .join(' ');
      map.set(lvl.levelNumber, { pathD, imageUrl: baseTrack.imageUrl });
    }
    return map;
  }, []);

  const filteredCars = useMemo(() => {
    return CARS.filter((c) => {
      const owned = save.ownedCarIds.includes(c.id);
      if (carFilter === 'owned') return owned;
      if (carFilter === 'locked') return !owned;
      return true;
    });
  }, [carFilter, save.ownedCarIds]);

  const filteredLevels = useMemo(() => {
    if (divisionFilter === 'all') return LEVELS;
    return LEVELS.filter((l) => l.division === divisionFilter);
  }, [divisionFilter]);

  const totalStarsEarned = useMemo(
    () => Object.values(save.levelStars).reduce((acc, s) => acc + s, 0),
    [save.levelStars]
  );
  const levelsClearedCount = Object.keys(save.levelStars).length;

  const isInspectedOwned = save.ownedCarIds.includes(inspectedCar.id);
  const isInspectedEquipped = save.selectedCarId === inspectedCar.id;
  const canAffordInspected = save.coins >= inspectedCar.price;
  const selectedPreview = levelPreviews.get(selectedLevel.levelNumber);

  const statRows: {
    label: string;
    value: number;
    equippedValue: number;
    display: string;
  }[] = [
    {
      label: 'Top Speed',
      value: Math.round((inspectedCar.topSpeedKmh / 410) * 100),
      equippedValue: Math.round((equippedCar.topSpeedKmh / 410) * 100),
      display: `${inspectedCar.topSpeedKmh} km/h`,
    },
    {
      label: 'Acceleration',
      value: inspectedCar.accelerationStat,
      equippedValue: equippedCar.accelerationStat,
      display: `${inspectedCar.accelerationStat} / 100`,
    },
    {
      label: 'Handling & Grip',
      value: inspectedCar.handlingStat,
      equippedValue: equippedCar.handlingStat,
      display: `${inspectedCar.handlingStat} / 100`,
    },
    {
      label: 'Nitro',
      value: inspectedCar.nitroStat,
      equippedValue: equippedCar.nitroStat,
      display: `${inspectedCar.nitroStat} / 100`,
    },
  ];

  const handleInspect = (car: CarSpec, switchToShowroom = false) => {
    soundEngine.playUiClick();
    setInspectedCarId(car.id);
    if (switchToShowroom) setActiveTab('showroom');
  };

  const handleCycleCar = (dir: -1 | 1) => {
    soundEngine.playUiClick();
    const nextIdx = (inspectedIndex + dir + CARS.length) % CARS.length;
    setInspectedCarId(CARS[nextIdx].id);
  };

  const handleCycleLevel = (dir: -1 | 1) => {
    const next = selectedLevel.levelNumber + dir;
    if (next >= 1 && next <= save.highestUnlockedLevel) {
      soundEngine.playUiClick();
      onSelectLevel(next);
    }
  };

  const handleEquipOrBuy = () => {
    if (isInspectedOwned) {
      soundEngine.playUiClick();
      onSelectCar(inspectedCar.id);
    } else if (canAffordInspected) {
      soundEngine.playPurchaseSuccess();
      onBuyCar(inspectedCar);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col overflow-x-clip">
      {/* Desktop 3-Zone Top Bar + Compact Mobile Header */}
      <header className="sticky top-0 z-20 bg-[#0B0E14]/96 md:backdrop-blur-md border-b border-white/8">
        <div className="max-w-[1320px] mx-auto px-3.5 sm:px-8 h-14 md:h-16 flex items-center justify-between gap-3 md:gap-8">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setActiveTab('showroom');
            }}
            className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Legends of Speed
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                { id: 'showroom', label: 'Showroom' },
                { id: 'stages', label: '20 Stages' },
                { id: 'dealership', label: '15 Cars' },
                { id: 'records', label: 'Records' },
              ] as { id: HubTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setActiveTab(tab.id);
                }}
                className={`h-16 flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-rose-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            <div className="flex items-center gap-1 sm:gap-1.5 text-xs sm:text-sm font-mono-num font-bold text-amber-400 whitespace-nowrap shrink-0">
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>{save.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onStartRace}
              className="min-h-[40px] px-3.5 sm:px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 sm:gap-2 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
              <span>Race {selectedLevel.levelNumber}</span>
            </button>
          </div>
        </div>

        {/* Mobile Sub-Navigation Bar */}
        <nav className="md:hidden grid grid-cols-4 border-t border-white/6 bg-[#0B0E14]/96">
          {(
            [
              { id: 'showroom', label: 'Showroom' },
              { id: 'stages', label: '20 Stages' },
              { id: 'dealership', label: '15 Cars' },
              { id: 'records', label: 'Records' },
            ] as { id: HubTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab(tab.id);
              }}
              className={`min-h-[44px] flex items-center justify-center text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'border-rose-500 text-white bg-white/[0.03]'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-3.5 sm:px-8 py-4 sm:py-8">
        {/* TAB 1: SHOWROOM & RACE LAUNCHPAD */}
        {activeTab === 'showroom' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch">
            <div className="lg:col-span-7 bg-[#121722] border border-white/8 rounded-xl p-4 sm:p-7 flex flex-col justify-between">
              <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
                <div>
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span>Tier {inspectedCar.tier} of 15</span>
                    <span aria-hidden="true">·</span>
                    <span>{inspectedCar.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {isInspectedEquipped
                        ? 'Equipped'
                        : isInspectedOwned
                        ? 'Owned'
                        : `${inspectedCar.price.toLocaleString()} coins`}
                    </span>
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white mt-1 tracking-tight text-balance">
                    {inspectedCar.name}
                  </h1>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playShowroomRev(inspectedCar);
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#1A2232] hover:bg-[#232D42] border border-white/10 text-xs font-semibold text-slate-200 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    Rev Engine
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={save.soundMuted ? 'Unmute audio' : 'Mute audio'}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-[#1A2232] hover:bg-[#232D42] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {save.soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Motorsport Studio Stage with Turntable Controls */}
              <div className="relative my-4 sm:my-5 py-6 sm:py-8 px-3 sm:px-4 rounded-xl border border-white/10 overflow-hidden bg-gradient-to-b from-[#171E2E] to-[#090C12] flex items-center justify-center min-h-[210px] sm:min-h-[260px]">
                <img
                  src="./src/assets/images/garage_bay_backdrop.jpg"
                  alt="Motorsport tuning bay backdrop"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090C12] via-[#090C12]/30 to-[#0B0E14]/55" />

                <button
                  type="button"
                  onClick={() => handleCycleCar(-1)}
                  aria-label="Previous car"
                  className="absolute left-2 sm:left-3 z-20 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg bg-[#0B0E14]/80 hover:bg-[#0B0E14] border border-white/15 text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="relative z-10 w-full max-w-md pt-5 sm:pt-7 px-8 sm:px-0">
                  <CarIllustration car={inspectedCar} showFloorReflection />
                </div>

                <button
                  type="button"
                  onClick={() => handleCycleCar(1)}
                  aria-label="Next car"
                  className="absolute right-2 sm:right-3 z-20 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg bg-[#0B0E14]/80 hover:bg-[#0B0E14] border border-white/15 text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-slate-400 max-w-md leading-relaxed">
                  {inspectedCar.description}
                </p>

                <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto">
                  {isInspectedEquipped ? (
                    <button
                      type="button"
                      onClick={onStartRace}
                      className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Race Stage {selectedLevel.levelNumber}
                    </button>
                  ) : isInspectedOwned ? (
                    <button
                      type="button"
                      onClick={handleEquipOrBuy}
                      className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      Equip Car
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAffordInspected}
                      onClick={handleEquipOrBuy}
                      className={`w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                        canAffordInspected
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {canAffordInspected ? (
                        <>
                          <Coins className="w-4 h-4" />
                          Buy for {inspectedCar.price.toLocaleString()} coins
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          Need {(inspectedCar.price - save.coins).toLocaleString()} more coins
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Garage Soundtrack Deck */}
              <div className="mt-4 pt-4 border-t border-white/8 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <Music className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">
                      Garage Audio · {musicInfo.trackLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    {musicInfo.hasCustomTrack
                      ? 'Saved locally in your browser and loops automatically in the garage.'
                      : musicInfo.usingBundledTrack
                      ? 'Shared soundtrack playing for all players · Load another song for this browser anytime.'
                      : 'Built-in rainy-night groove · Load a song for this browser, or add public/audio/garage.mp3 to share one with all players.'}
                  </p>
                  {audioError && <p className="text-[11px] text-rose-400 mt-1">{audioError}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.setGarageMusicEnabled(!musicInfo.enabled);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      musicInfo.enabled && !save.soundMuted
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-[#1A2232] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {musicInfo.enabled ? 'Music On' : 'Music Off'}
                  </button>

                  <label className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1A2232] hover:bg-[#232D42] border border-white/10 text-xs font-semibold text-slate-200 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-sky-400" />
                    <span>{musicInfo.hasCustomTrack ? 'Change Song' : 'Load Song'}</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="audio/*,.mp3,.m4a,.ogg,.wav"
                      onChange={handleAudioFileChange}
                      className="sr-only"
                    />
                  </label>

                  {musicInfo.hasCustomTrack && (
                    <button
                      type="button"
                      onClick={() => {
                        void soundEngine.removeCustomGarageTrack();
                      }}
                      aria-label="Reset to built-in track"
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#1A2232] hover:bg-[#232D42] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Specs & Next Stage Controls */}
            <div className="lg:col-span-5 bg-[#121722] border border-white/8 rounded-xl p-4 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-white/8 pb-3.5">
                  <h2 className="font-display text-2xl font-bold text-white">Vehicle Specs</h2>
                  <span className="text-xs text-slate-400">vs {equippedCar.name}</span>
                </div>

                <div className="mt-5 space-y-4">
                  {statRows.map((row) => {
                    const delta = row.value - row.equippedValue;
                    return (
                      <div key={row.label}>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-slate-300 font-medium">{row.label}</span>
                          <div className="flex items-center gap-2 font-mono-num">
                            {inspectedCar.id !== equippedCar.id && delta !== 0 && (
                              <span className={delta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                {delta > 0 ? `+${delta}` : delta}
                              </span>
                            )}
                            <span className="text-white font-semibold">{row.display}</span>
                          </div>
                        </div>
                        <div className="relative h-2 bg-slate-800/90 rounded-full overflow-hidden">
                          <div
                            className="absolute inset-y-0 left-0 bg-slate-600/50 rounded-full"
                            style={{ width: `${row.equippedValue}%` }}
                          />
                          <div
                            className="relative h-full bg-rose-500 rounded-full transition-[width] duration-300"
                            style={{ width: `${row.value}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-7 pt-5 border-t border-white/8 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Active Stage</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={selectedLevel.levelNumber <= 1}
                      onClick={() => handleCycleLevel(-1)}
                      aria-label="Previous stage"
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#1A2232] border border-white/10 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-mono-num text-xs font-bold text-white px-1">
                      {selectedLevel.levelNumber} / {save.highestUnlockedLevel}
                    </span>
                    <button
                      type="button"
                      disabled={selectedLevel.levelNumber >= save.highestUnlockedLevel}
                      onClick={() => handleCycleLevel(1)}
                      aria-label="Next stage"
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#1A2232] border border-white/10 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {selectedPreview && (
                  <div className="relative h-24 rounded-lg overflow-hidden bg-gradient-to-br from-slate-800 to-slate-950 border border-white/8">
                    <img
                      src={selectedPreview.imageUrl}
                      alt={selectedLevel.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14]/90 via-[#0B0E14]/40 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-slate-300">
                          {selectedLevel.division} · {formatWeather(selectedLevel.weather)}
                        </div>
                        <div className="text-sm font-bold text-white">{selectedLevel.name}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiClick();
                          setActiveTab('stages');
                        }}
                        className="text-xs font-semibold text-rose-400 hover:text-rose-300 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        All 20 Stages
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 text-sm pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Distance</span>
                    <span className="font-mono-num text-slate-200">
                      {selectedLevel.distanceMeters.toLocaleString()} m
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Rival Field</span>
                    <span className="text-slate-200 text-right">
                      7 drivers (Tier {Math.max(equippedCar.tier, selectedLevel.opponentBaseTier)}+)
                      {equippedCar.tier < selectedLevel.recommendedTier && (
                        <span className="text-amber-400 font-semibold">
                          {' '}
                          · Hard (Car Tier {equippedCar.tier} vs Rec. {selectedLevel.recommendedTier})
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Payouts</span>
                    <span className="font-mono-num text-amber-400 font-semibold">
                      1st 1,200 · 2nd 800 · 3rd 500
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: 20 CHAMPIONSHIP STAGES */}
        {activeTab === 'stages' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
                  20-Stage Championship
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Place Top 3 on any stage to collect prize coins and unlock the next round.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-mono-num text-amber-400 font-semibold flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  {totalStarsEarned} / 60 Stars
                </span>

                <div className="flex items-center gap-1 p-1 bg-[#121722] border border-white/8 rounded-lg overflow-x-auto max-w-full touch-pan-x touch-pan-y">
                  {(
                    [
                      { id: 'all', label: 'All 20' },
                      { id: 'Rookie Series', label: '1–5 Rookie' },
                      { id: 'Clubsport Cup', label: '6–10 Clubsport' },
                      { id: 'Grand Tour', label: '11–15 Grand Tour' },
                      { id: 'Pro Championship', label: '16–20 Pro' },
                    ] as { id: DivisionFilter; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playUiClick();
                        setDivisionFilter(tab.id);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        divisionFilter === tab.id
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredLevels.map((lvl) => {
                const unlocked = lvl.levelNumber <= save.highestUnlockedLevel;
                const selected = lvl.levelNumber === save.selectedLevelNumber;
                const stars = save.levelStars[lvl.levelNumber] ?? 0;
                const bestTime = save.bestTimesByLevel[lvl.levelNumber];
                const preview = levelPreviews.get(lvl.levelNumber);
                const underpowered = unlocked && equippedCar.tier < lvl.recommendedTier;

                return (
                  <button
                    key={lvl.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked) return;
                      soundEngine.playUiClick();
                      onSelectLevel(lvl.levelNumber);
                    }}
                    className={`text-left rounded-xl overflow-hidden border transition-all flex flex-col justify-between ${
                      !unlocked
                        ? 'bg-[#0F131D] border-white/5 opacity-60 cursor-not-allowed'
                        : selected
                        ? 'bg-[#182032] border-rose-500/80 cursor-pointer'
                        : 'bg-[#121722] border-white/8 hover:border-white/22 cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-slate-800 to-slate-950">
                        {preview && (
                          <img
                            src={preview.imageUrl}
                            alt={`Stage ${lvl.levelNumber}: ${lvl.name}`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-cover ${unlocked ? '' : 'grayscale'}`}
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#121722] via-black/35 to-transparent" />
                        <div className="absolute top-2.5 left-3 font-mono-num text-xs font-bold text-white bg-[#0B0E14]/82 px-2 py-0.5 rounded">
                          STAGE {lvl.levelNumber}
                        </div>

                        {!unlocked && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                            <Lock className="w-6 h-6 text-slate-300" />
                          </div>
                        )}

                        {preview && (
                          <svg
                            width="46"
                            height="46"
                            viewBox="0 0 100 100"
                            className="absolute bottom-2 right-2 rounded-lg bg-[#0B0E14]/85 border border-white/10 p-1"
                          >
                            <path
                              d={preview.pathD}
                              fill="none"
                              stroke={selected ? '#F43F5E' : '#CBD5E1'}
                              strokeWidth="5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </div>

                      <div className="p-4 pb-0">
                        <div className="text-[11px] text-slate-400">
                          {lvl.division} · {formatWeather(lvl.weather)}
                        </div>
                        <h3 className="text-base font-bold text-white mt-0.5 truncate">
                          {lvl.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                          {lvl.description}
                        </p>
                      </div>
                    </div>

                    <div className="m-4 mt-3 pt-2.5 border-t border-white/8 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span
                        className={`font-mono-num ${
                          underpowered && !bestTime ? 'text-amber-400 font-semibold' : 'text-slate-300'
                        }`}
                      >
                        {bestTime
                          ? `${bestTime.toFixed(1)}s`
                          : unlocked
                          ? `Rec. Tier ${lvl.recommendedTier}`
                          : `Clear Stage ${lvl.levelNumber - 1}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: 15-CAR DEALERSHIP */}
        {activeTab === 'dealership' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
                  15-Car Dealership
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Select a car to inspect in the showroom, equip owned rides, or purchase upgrades.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#121722] border border-white/8 rounded-lg">
                {(
                  [
                    { id: 'all', label: `All (${CARS.length})` },
                    { id: 'owned', label: `Owned (${save.ownedCarIds.length})` },
                    { id: 'locked', label: `Shop (${CARS.length - save.ownedCarIds.length})` },
                  ] as { id: CarFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      setCarFilter(tab.id);
                    }}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      carFilter === tab.id
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {filteredCars.map((car) => {
                const owned = save.ownedCarIds.includes(car.id);
                const equipped = save.selectedCarId === car.id;
                const selectedForInspect = inspectedCar.id === car.id;
                const affordable = save.coins >= car.price;

                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => handleInspect(car, true)}
                    className={`text-left rounded-xl p-4 border transition-all cursor-pointer flex flex-col justify-between ${
                      selectedForInspect
                        ? 'bg-[#182032] border-rose-500/75'
                        : equipped
                        ? 'bg-[#141B29] border-emerald-500/45 hover:border-emerald-400/75'
                        : 'bg-[#121722] border-white/8 hover:border-white/22'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-mono-num font-semibold">Tier {car.tier}</span>
                        <span
                          className={`font-semibold ${
                            equipped
                              ? 'text-emerald-400'
                              : owned
                              ? 'text-slate-300'
                              : affordable
                              ? 'text-amber-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {equipped
                            ? 'Equipped'
                            : owned
                            ? 'Owned'
                            : `${car.price.toLocaleString()} coins`}
                        </span>
                      </div>

                      <div className="text-base font-bold text-white mt-1 truncate">
                        {car.name}
                      </div>
                      <div className="text-xs text-slate-400 truncate">{car.category}</div>

                      <div className="my-3">
                        <CarIllustration car={car} />
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/8 flex items-center justify-between text-xs font-mono-num text-slate-300">
                      <span>{car.topSpeedKmh} km/h</span>
                      <span>Grip {car.handlingStat}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 4: CAREER RECORDS */}
        {activeTab === 'records' && (
          <section className="space-y-6">
            <div className="bg-[#121722] border border-white/8 rounded-xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-10">
                <div>
                  <div className="text-xs text-slate-400">Stages Cleared</div>
                  <div className="font-mono-num text-2xl font-bold text-white mt-1">
                    {levelsClearedCount} / 20
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Garage</div>
                  <div className="font-mono-num text-2xl font-bold text-white mt-1">
                    {save.ownedCarIds.length} / 15 Cars
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">1st Place Wins</div>
                  <div className="font-mono-num text-2xl font-bold text-amber-400 mt-1 flex items-center gap-1.5">
                    <Trophy className="w-5 h-5" />
                    {save.wins}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Podium Finishes</div>
                  <div className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
                    {save.podiums}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-4 py-2 rounded-lg border border-white/12 text-xs font-medium text-slate-400 hover:text-white hover:border-white/25 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Progress
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-rose-400">Reset all stages, coins &amp; cars?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetCareer();
                        setInspectedCarId(CARS[0].id);
                        setConfirmReset(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-[#121722] border border-white/8 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-white">Stage Timing Sheet</h2>
                <span className="text-xs font-mono-num text-slate-400">
                  {totalStarsEarned} / 60 Stars
                </span>
              </div>
              <div className="overflow-x-auto touch-pan-x touch-pan-y">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#0E131C] text-xs text-slate-400 border-b border-white/8">
                    <tr>
                      <th className="py-3 px-5 font-medium">Stage</th>
                      <th className="py-3 px-4 font-medium">Circuit</th>
                      <th className="py-3 px-4 font-medium">Division</th>
                      <th className="py-3 px-4 font-medium">Conditions</th>
                      <th className="py-3 px-4 font-medium">Stars</th>
                      <th className="py-3 px-5 font-medium text-right">Best Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {LEVELS.map((lvl) => {
                      const unlocked = lvl.levelNumber <= save.highestUnlockedLevel;
                      const stars = save.levelStars[lvl.levelNumber] ?? 0;
                      const best = save.bestTimesByLevel[lvl.levelNumber];
                      return (
                        <tr
                          key={lvl.id}
                          className={unlocked ? 'text-slate-200' : 'text-slate-500'}
                        >
                          <td className="py-3 px-5 font-mono-num font-semibold">
                            {lvl.levelNumber}
                          </td>
                          <td className="py-3 px-4 font-medium">{lvl.name}</td>
                          <td className="py-3 px-4 text-xs text-slate-400">{lvl.division}</td>
                          <td className="py-3 px-4 text-xs text-slate-400">
                            {formatWeather(lvl.weather)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1">
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3.5 h-3.5 ${
                                    s <= stars
                                      ? 'text-amber-400 fill-amber-400'
                                      : 'text-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-5 font-mono-num text-right">
                            {best ? `${best.toFixed(2)}s` : unlocked ? '—' : 'Locked'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
