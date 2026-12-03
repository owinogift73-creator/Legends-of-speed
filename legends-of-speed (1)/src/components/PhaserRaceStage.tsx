import React, { useEffect, useMemo, useRef, useState } from 'react';
import Phaser from 'phaser';
import {
  ArrowRight,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { createRaceEventBus, HudSnapshot, TouchInputState } from '../game/RaceEventBus';
import { BootScene } from '../game/scenes/BootScene';
import { RaceScene } from '../game/scenes/RaceScene';
import { buildTrack } from '../game/trackBuilder';
import { CarSpec, LevelDefinition, RaceResult, TrackDefinition } from '../types/game';

interface PhaserRaceStageProps {
  car: CarSpec;
  track: TrackDefinition;
  level: LevelDefinition;
  muted: boolean;
  onToggleMute: () => void;
  onRaceComplete: (result: RaceResult) => void;
  onNextLevel: (nextLevelNumber: number) => void;
  onExitToGarage: () => void;
  coinsBalance: number;
}

function getOrdinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function getCoinsForPosition(pos: number): number {
  if (pos === 1) return 1200;
  if (pos === 2) return 800;
  if (pos === 3) return 500;
  return 0;
}

export const PhaserRaceStage: React.FC<PhaserRaceStageProps> = ({
  car,
  track,
  level,
  muted,
  onToggleMute,
  onRaceComplete,
  onNextLevel,
  onExitToGarage,
  coinsBalance,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const eventBusRef = useRef<Phaser.Events.EventEmitter | null>(null);
  const onRaceCompleteRef = useRef(onRaceComplete);
  onRaceCompleteRef.current = onRaceComplete;

  const [paused, setPaused] = useState(false);
  const [autoGas, setAutoGas] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      'ontouchstart' in window
    );
  });
  const [activeTouch, setActiveTouch] = useState<Record<keyof TouchInputState, boolean>>({
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
  });
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null);
  const [raceKey, setRaceKey] = useState(0);

  const builtPreview = useMemo(
    () => buildTrack(track, car.tier, level),
    [track, car.tier, level]
  );

  const [hud, setHud] = useState<HudSnapshot>({
    position: 8,
    speedKmh: 0,
    gear: 1,
    rpmNorm: 0.15,
    nitroPct: 100,
    boosting: false,
    padBoosting: false,
    drafting: false,
    distanceRemainingM: builtPreview.targetMeters,
    totalDistanceM: builtPreview.targetMeters,
    progressPct: 0,
    elapsedSec: 0,
    countdownStep: 3,
    countdownLabel: '3',
    calloutBanner: null,
    racerMinimapNorms: [],
  });

  useEffect(() => {
    setRaceResult(null);
    setPaused(false);
  }, [level.levelNumber]);

  useEffect(() => {
    if (paused || raceResult) {
      setActiveTouch({ up: false, down: false, left: false, right: false, boost: false });
      eventBusRef.current?.emit('touch-input', {
        up: false,
        down: false,
        left: false,
        right: false,
        boost: false,
      });
    }
  }, [paused, raceResult]);

  useEffect(() => {
    const parentEl = containerRef.current;
    if (!parentEl) return;

    const eventBus = createRaceEventBus();
    eventBusRef.current = eventBus;

    const handleTogglePause = () => {
      setPaused((prev) => !prev);
    };
    eventBus.on('request-pause-toggle', handleTogglePause);

    const sessionConfig = {
      car,
      track,
      level,
      onHudUpdate: (snapshot: HudSnapshot) => {
        setHud(snapshot);
      },
      onRaceFinish: (result: RaceResult) => {
        setRaceResult(result);
        onRaceCompleteRef.current(result);
      },
    };

    const bootScene = new BootScene(sessionConfig, eventBus);
    const raceScene = new RaceScene();

    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: parentEl,
      width: Math.max(320, parentEl.clientWidth),
      height: Math.max(240, parentEl.clientHeight),
      backgroundColor: '#0B0E14',
      banner: false,
      disableContextMenu: true,
      render: {
        roundPixels: true,
        antialias: false,
      },
      input: {
        activePointers: 4,
        mouse: {
          preventDefaultWheel: false,
        },
        touch: {
          capture: false,
        },
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [bootScene, raceScene],
    });

    return () => {
      eventBus.off('request-pause-toggle', handleTogglePause);
      eventBus.removeAllListeners();
      eventBusRef.current = null;
      soundEngine.stopEngine();
      game.destroy(true);
    };
  }, [car, track, level, raceKey]);

  useEffect(() => {
    eventBusRef.current?.emit('set-paused', paused);
  }, [paused]);

  useEffect(() => {
    eventBusRef.current?.emit('set-autogas', autoGas);
  }, [autoGas]);

  const setTouchKey = (key: keyof TouchInputState, active: boolean) => {
    setActiveTouch((prev) => (prev[key] === active ? prev : { ...prev, [key]: active }));
    eventBusRef.current?.emit('touch-input', { [key]: active });
  };

  const makeTouchHandlers = (key: keyof TouchInputState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      soundEngine.unlock();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      setTouchKey(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setTouchKey(key, false);
    },
    onPointerCancel: () => setTouchKey(key, false),
    onLostPointerCapture: () => setTouchKey(key, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const handleRestart = () => {
    soundEngine.playUiClick();
    setRaceResult(null);
    setPaused(false);
    setRaceKey((k) => k + 1);
  };

  const handleExit = () => {
    soundEngine.stopEngine();
    soundEngine.playUiClick();
    onExitToGarage();
  };

  const minimapPts = builtPreview.minimapPoints;
  const minimapPathD =
    minimapPts.length > 1
      ? minimapPts
          .map(
            (pt, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${(pt.x * 84 + 12).toFixed(1)} ${(pt.y * 84 + 12).toFixed(1)}`
          )
          .join(' ')
      : '';

  const rpmArcCircumference = 188.5;
  const rpmStrokeOffset = rpmArcCircumference * (1 - Math.min(1, Math.max(0.05, hud.rpmNorm)));

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#0B0E14] select-none">
      {/* Phaser 4 HTML5 Canvas Mount */}
      <div ref={containerRef} className="w-full h-full touch-none" />

      {/* TOP BROADCAST HUD */}
      <div className="pointer-events-none absolute top-0 inset-x-0 px-2.5 sm:px-5 pt-[max(0.625rem,env(safe-area-inset-top))] flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          <div className="pointer-events-auto flex items-stretch gap-2 sm:gap-3">
            <div className="bg-[#0B0E14]/88 lg:backdrop-blur-md border border-white/14 rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 flex items-baseline gap-1.5 sm:gap-2">
              <span
                className={`font-display text-3xl sm:text-5xl font-extrabold leading-none tabular-nums ${
                  hud.position === 1
                    ? 'text-amber-400'
                    : hud.position <= 3
                    ? 'text-emerald-400'
                    : 'text-white'
                }`}
              >
                {getOrdinal(hud.position)}
              </span>
              <span className="font-mono-num text-[11px] sm:text-xs text-slate-400">/ 8</span>
            </div>

            {/* Compact Speed / Gear / Nitro readout for mobile & tablet so bottom corners stay clear for thumbs */}
            <div
              className={`${
                showTouchControls ? 'flex lg:hidden' : 'flex sm:hidden'
              } flex-col justify-center bg-[#0B0E14]/88 lg:backdrop-blur-md border border-white/14 rounded-lg px-2.5 py-1.5 min-w-[106px]`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono-num text-lg font-bold text-white leading-none">
                  {hud.speedKmh}
                  <span className="text-[10px] text-slate-400 font-normal ml-0.5">km/h</span>
                </span>
                <span className="font-display text-sm font-extrabold text-amber-400 leading-none">
                  G{hud.gear}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.boosting || hud.padBoosting ? 'bg-amber-400' : 'bg-sky-400'
                    }`}
                    style={{ width: `${hud.nitroPct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] text-sky-300 leading-none">
                  {hud.nitroPct}%
                </span>
              </div>
            </div>

            {/* Desktop Stage Info Card */}
            <div className="hidden lg:flex flex-col justify-center bg-[#0B0E14]/88 lg:backdrop-blur-md border border-white/14 rounded-lg px-4 py-2">
              <div className="text-xs font-semibold text-white tracking-wide flex items-center gap-2">
                <span>
                  Stage {level.levelNumber} / 20 · {level.name}
                </span>
                {car.tier < level.recommendedTier && (
                  <span className="text-amber-400 font-semibold">
                    · Underpowered (Tier {car.tier} vs {level.recommendedTier})
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                <span>{level.division}</span>
                <span aria-hidden="true">·</span>
                <span>{car.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{hud.elapsedSec.toFixed(1)}s</span>
              </div>
            </div>
          </div>

          {/* Center Distance Strip (sm and larger) */}
          <div className="hidden sm:block flex-1 max-w-md mx-auto bg-[#0B0E14]/88 lg:backdrop-blur-md border border-white/14 rounded-lg px-4 py-2.5">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 font-medium">
                Stage {level.levelNumber} · Finish
              </span>
              <span className="font-mono-num font-bold text-white">
                {hud.distanceRemainingM.toLocaleString()} m
              </span>
            </div>
            <div className="relative h-2 bg-slate-800 rounded-full overflow-visible">
              <div
                className="h-full bg-rose-500 rounded-full transition-[width] duration-75"
                style={{ width: `${hud.progressPct}%` }}
              />
              {hud.racerMinimapNorms.map((dot, idx) => (
                <div
                  key={idx}
                  className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full ${
                    dot.isPlayer
                      ? 'w-3.5 h-3.5 bg-white ring-2 ring-rose-500 z-10'
                      : 'w-2 h-2 opacity-85'
                  }`}
                  style={{
                    left: `${dot.norm * 100}%`,
                    backgroundColor: dot.isPlayer ? '#FFFFFF' : dot.color,
                  }}
                />
              ))}
              <Flag className="w-3 h-3 text-amber-400 absolute -right-1 -top-3.5" />
            </div>
          </div>

          {/* Right Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setAutoGas((v) => !v)}
              className={`inline-flex items-center justify-center px-2.5 sm:px-3 min-h-[44px] sm:min-h-[38px] rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoGas
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-[#0B0E14]/88 border-white/14 text-slate-300 hover:text-white'
              }`}
            >
              Auto {autoGas ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center rounded-lg bg-[#0B0E14]/88 lg:backdrop-blur-md border border-white/14 text-slate-200 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setPaused((p) => !p);
              }}
              aria-label="Pause race"
              className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center rounded-lg bg-[#0B0E14]/88 lg:backdrop-blur-md border border-white/14 text-slate-200 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Portrait Mobile Distance Strip */}
        <div className="sm:hidden bg-[#0B0E14]/85 lg:backdrop-blur-md border border-white/14 rounded-lg px-3 py-2">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-slate-300 font-medium truncate">
              Stage {level.levelNumber} · {level.name}
            </span>
            <span className="font-mono-num font-bold text-white shrink-0 ml-2">
              {hud.distanceRemainingM.toLocaleString()} m
            </span>
          </div>
          <div className="relative h-1.5 bg-slate-800 rounded-full overflow-visible">
            <div
              className="h-full bg-rose-500 rounded-full transition-[width] duration-75"
              style={{ width: `${hud.progressPct}%` }}
            />
            {hud.racerMinimapNorms.map((dot, idx) => (
              <div
                key={idx}
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full ${
                  dot.isPlayer
                    ? 'w-3 h-3 bg-white ring-2 ring-rose-500 z-10'
                    : 'w-1.5 h-1.5 opacity-85'
                }`}
                style={{
                  left: `${dot.norm * 100}%`,
                  backgroundColor: dot.isPlayer ? '#FFFFFF' : dot.color,
                }}
              />
            ))}
            <Flag className="w-2.5 h-2.5 text-amber-400 absolute -right-0.5 -top-3" />
          </div>
        </div>
      </div>

      {/* STARTING LIGHTS COUNTDOWN */}
      {hud.countdownLabel && !raceResult && !paused && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4">
          <div className="flex items-center gap-3 bg-[#0B0E14]/88 border border-white/15 px-5 py-3 rounded-xl">
            {[3, 2, 1].map((lightNum) => {
              const lit = hud.countdownStep >= 1 && hud.countdownStep <= lightNum;
              const go = hud.countdownStep === 0;
              return (
                <div
                  key={lightNum}
                  className={`w-6 h-6 rounded-full transition-colors ${
                    go
                      ? 'bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.9)]'
                      : lit
                      ? 'bg-rose-500 shadow-[0_0_18px_rgba(244,63,94,0.9)]'
                      : 'bg-slate-800'
                  }`}
                />
              );
            })}
          </div>
          <div className="font-display text-7xl sm:text-9xl font-extrabold tracking-tight text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]">
            {hud.countdownLabel}
          </div>
        </div>
      )}

      {hud.calloutBanner && !raceResult && (
        <div className="pointer-events-none absolute top-28 sm:top-24 left-1/2 -translate-x-1/2 bg-emerald-500/92 text-slate-950 font-display font-bold text-sm sm:text-lg tracking-wide px-3.5 py-1 rounded-md shadow-lg whitespace-nowrap">
          {hud.calloutBanner}
        </div>
      )}

      {hud.drafting && !raceResult && (
        <div className="pointer-events-none absolute bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 bg-sky-500/90 text-slate-950 font-semibold text-xs tracking-wide px-3 py-1 rounded-md whitespace-nowrap">
          Slipstream Drafting · +6% Speed
        </div>
      )}

      {/* BOTTOM LEFT: Circuit Mini-Map (desktop only so mobile corners stay clear) */}
      <div className="pointer-events-none hidden lg:flex flex-col items-center absolute bottom-5 left-5 bg-[#0B0E14]/88 lg:backdrop-blur-md border border-white/14 rounded-lg p-2.5">
        <svg width="108" height="108" viewBox="0 0 108 108" className="overflow-visible">
          {minimapPathD && (
            <>
              <path
                d={minimapPathD}
                fill="none"
                stroke="#334155"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={minimapPathD}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}
          {minimapPts.length > 1 &&
            hud.racerMinimapNorms.map((racer, idx) => {
              const pIdx = Math.min(
                minimapPts.length - 1,
                Math.max(0, Math.floor(racer.norm * (minimapPts.length - 1)))
              );
              const pt = minimapPts[pIdx];
              return (
                <circle
                  key={idx}
                  cx={pt.x * 84 + 12}
                  cy={pt.y * 84 + 12}
                  r={racer.isPlayer ? 4.8 : 2.8}
                  fill={racer.isPlayer ? '#F43F5E' : racer.color}
                  stroke={racer.isPlayer ? '#FFFFFF' : 'none'}
                  strokeWidth={racer.isPlayer ? 1.5 : 0}
                />
              );
            })}
        </svg>
        <span className="text-[11px] text-slate-400 font-medium mt-0.5">
          Stage {level.levelNumber}
        </span>
      </div>

      {/* BOTTOM RIGHT: Tachometer Arc, Speedometer, Gear & Nitro (hidden on touch < lg to keep pedals clear) */}
      <div
        className={`pointer-events-none ${
          showTouchControls ? 'hidden lg:block' : 'hidden sm:block'
        } absolute bottom-5 right-5 bg-[#0B0E14]/88 lg:backdrop-blur-md border border-white/14 rounded-lg px-4 py-3 w-64`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-mono-num text-5xl font-bold leading-none text-white">
              {hud.speedKmh}
            </div>
            <div className="text-xs text-slate-400 font-medium mt-1">
              km/h · Top {car.topSpeedKmh}
            </div>
          </div>

          <div className="relative w-20 h-14 flex items-end justify-center shrink-0">
            <svg width="80" height="54" viewBox="0 0 80 54" className="overflow-visible">
              <path
                d="M 10 48 A 30 30 0 1 1 70 48"
                fill="none"
                stroke="#1E293B"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d="M 10 48 A 30 30 0 1 1 70 48"
                fill="none"
                stroke={hud.rpmNorm > 0.85 ? '#F43F5E' : '#10B981'}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={rpmArcCircumference}
                strokeDashoffset={rpmStrokeOffset}
              />
            </svg>
            <div className="absolute bottom-0 text-center">
              <div className="text-[10px] text-slate-400 leading-none">Gear</div>
              <div className="font-display text-2xl font-extrabold text-amber-400 leading-none">
                {hud.gear}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-300">
          <span className="flex items-center gap-1 font-medium">
            <Zap className="w-3 h-3 text-sky-400" />
            {hud.padBoosting ? 'Turbo Pad Active' : 'Nitro (Space)'}
          </span>
          <span className="font-mono-num">{hud.nitroPct}%</span>
        </div>
        <div className="mt-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`h-full transition-[width] duration-75 ${
              hud.boosting || hud.padBoosting ? 'bg-amber-400' : 'bg-sky-400'
            }`}
            style={{ width: `${hud.nitroPct}%` }}
          />
        </div>
      </div>

      {/* MULTI-TOUCH MOBILE CONTROLS (works in both Portrait & Landscape) */}
      {showTouchControls && !paused && !raceResult && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-3 sm:px-6 pb-[max(1rem,env(safe-area-inset-bottom))] flex items-end justify-between z-20">
          {/* Left Thumb: Steering */}
          <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3 touch-none">
            <button
              type="button"
              aria-label="Steer left"
              {...makeTouchHandlers('left')}
              className={`touch-none select-none w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl border text-2xl font-bold flex items-center justify-center transition-transform ${
                activeTouch.left
                  ? 'bg-white/25 border-white/60 text-white scale-95'
                  : 'bg-[#0B0E14]/82 border-white/22 text-slate-100'
              }`}
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="Steer right"
              {...makeTouchHandlers('right')}
              className={`touch-none select-none w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl border text-2xl font-bold flex items-center justify-center transition-transform ${
                activeTouch.right
                  ? 'bg-white/25 border-white/60 text-white scale-95'
                  : 'bg-[#0B0E14]/82 border-white/22 text-slate-100'
              }`}
            >
              ▶
            </button>
          </div>

          {/* Right Thumb: Brake, Nitro, Gas */}
          <div className="pointer-events-auto flex items-end gap-2 sm:gap-2.5 touch-none">
            <button
              type="button"
              aria-label="Brake"
              {...makeTouchHandlers('down')}
              className={`touch-none select-none w-14 h-14 sm:w-16 sm:h-16 rounded-xl border text-xs font-bold flex flex-col items-center justify-center transition-transform ${
                activeTouch.down
                  ? 'bg-amber-500 text-slate-950 border-amber-300 scale-95'
                  : 'bg-[#0B0E14]/82 border-white/22 text-slate-200'
              }`}
            >
              Brake
            </button>
            <button
              type="button"
              aria-label="Nitro boost"
              {...makeTouchHandlers('boost')}
              className={`touch-none select-none w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-0.5 transition-transform ${
                activeTouch.boost
                  ? 'bg-sky-400 text-slate-950 border-sky-200 scale-95'
                  : 'bg-sky-500/85 border-sky-300/40 text-slate-950'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>Nitro</span>
            </button>
            <button
              type="button"
              aria-label="Accelerate"
              {...makeTouchHandlers('up')}
              className={`touch-none select-none w-16 h-20 sm:w-[76px] sm:h-24 rounded-xl border text-xs font-extrabold tracking-wide flex flex-col items-center justify-center gap-0.5 transition-transform ${
                activeTouch.up || autoGas
                  ? 'bg-rose-500 text-white border-rose-300 scale-95'
                  : 'bg-rose-600/90 border-rose-400/50 text-white'
              }`}
            >
              <span>Gas</span>
              {autoGas && <span className="text-[10px] font-medium opacity-90">Auto</span>}
            </button>
          </div>
        </div>
      )}

      {!showTouchControls && !paused && !raceResult && (
        <div className="pointer-events-none hidden lg:block absolute bottom-5 left-40 text-xs text-slate-300/80 bg-[#0B0E14]/75 px-3 py-1.5 rounded-lg border border-white/10">
          W / ↑ Gas · A / D Steer · S / ↓ Brake · Space Nitro · P Pause
        </div>
      )}

      {/* PAUSE MODAL */}
      {paused && !raceResult && (
        <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-30 touch-pan-y">
          <div className="bg-[#121722] border border-white/14 rounded-xl p-5 sm:p-6 w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-contain touch-pan-y">
            <h2 className="font-display text-3xl font-bold text-white">Race Paused</h2>
            <p className="text-sm text-slate-400 mt-1">
              Stage {level.levelNumber}: {level.name} · {car.name}
            </p>

            <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAutoGas((v) => !v)}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  autoGas
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    : 'bg-[#0B0E14] border-white/12 text-slate-300'
                }`}
              >
                Auto-Gas: {autoGas ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => setShowTouchControls((v) => !v)}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  showTouchControls
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                    : 'bg-[#0B0E14] border-white/12 text-slate-300'
                }`}
              >
                Touch Pads: {showTouchControls ? 'On' : 'Off'}
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setPaused(false);
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" /> Resume Race
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Restart Stage
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-transparent border border-white/15 hover:bg-white/5 text-slate-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Wrench className="w-4 h-4" /> Return to Garage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POST-RACE PODIUM & RESULTS */}
      {raceResult && (
        <div className="absolute inset-0 bg-black/82 lg:backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-40 overflow-y-auto overscroll-contain touch-pan-y">
          <div className="bg-[#121722] border border-white/14 rounded-xl p-4 sm:p-8 w-full max-w-2xl my-auto max-h-[92dvh] overflow-y-auto overscroll-contain touch-pan-y">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4 sm:pb-5">
              <div>
                <div className="text-xs text-slate-400 font-medium flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span>Stage {raceResult.levelNumber} / 20</span>
                  <span aria-hidden="true">·</span>
                  <span>{raceResult.levelName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{raceResult.finishTimeSec.toFixed(2)}s</span>
                </div>
                <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white mt-1 flex items-center gap-2.5 sm:gap-3">
                  {raceResult.playerPosition <= 3 && (
                    <Trophy
                      className={`w-7 h-7 sm:w-9 sm:h-9 shrink-0 ${
                        raceResult.playerPosition === 1
                          ? 'text-amber-400'
                          : raceResult.playerPosition === 2
                          ? 'text-slate-300'
                          : 'text-amber-600'
                      }`}
                    />
                  )}
                  Finished {getOrdinal(raceResult.playerPosition)} of 8
                </h2>

                <div className="flex items-center gap-1.5 mt-2">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`w-5 h-5 ${
                        s <= raceResult.starsEarned
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                  <span className="text-xs text-slate-400 ml-2">
                    {raceResult.playerPosition <= 3
                      ? raceResult.levelNumber === 20
                        ? 'Final Championship Cleared'
                        : raceResult.unlockedNextLevel
                        ? `Stage ${raceResult.unlockedNextLevel} Unlocked`
                        : 'Stage Cleared'
                      : 'Finish Top 3 to unlock the next stage'}
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <div className="text-xs text-slate-400">Prize Earned</div>
                <div
                  className={`font-mono-num text-2xl sm:text-3xl font-bold mt-0.5 ${
                    raceResult.coinsEarned > 0 ? 'text-amber-400' : 'text-slate-400'
                  }`}
                >
                  +{raceResult.coinsEarned.toLocaleString()} coins
                </div>
                <div className="text-xs text-slate-400 font-mono-num mt-0.5">
                  Balance: {coinsBalance.toLocaleString()} coins
                </div>
              </div>
            </div>

            {raceResult.coinsEarned === 0 && (
              <div className="mt-4 text-xs text-slate-300 bg-slate-800/70 rounded-lg px-3.5 py-2.5">
                Finish Top 3 to unlock the next stage and earn prize money: 1st = 1,200 · 2nd = 800 · 3rd = 500.
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mt-4">
              <div className="bg-[#0B0E14]/75 rounded-lg px-3 py-2.5">
                <div className="text-xs text-slate-400">Top Speed</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-white mt-0.5">
                  {raceResult.topSpeedReachedKmh} km/h
                </div>
              </div>
              <div className="bg-[#0B0E14]/75 rounded-lg px-3 py-2.5">
                <div className="text-xs text-slate-400">Overtakes</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-white mt-0.5">
                  {raceResult.overtakesCount}
                </div>
              </div>
              <div className="bg-[#0B0E14]/75 rounded-lg px-3 py-2.5">
                <div className="text-xs text-slate-400">Boost Pads</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-sky-400 mt-0.5">
                  {raceResult.boostPadsHit}
                </div>
              </div>
              <div className="bg-[#0B0E14]/75 rounded-lg px-3 py-2.5">
                <div className="text-xs text-slate-400">Time</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-white mt-0.5">
                  {raceResult.finishTimeSec.toFixed(2)}s
                </div>
              </div>
            </div>

            <div className="mt-4 sm:mt-5 max-h-48 sm:max-h-52 overflow-y-auto overscroll-contain touch-pan-y divide-y divide-white/8 border border-white/10 rounded-lg bg-[#0B0E14]/65">
              {raceResult.standings.map((entry) => {
                const payout = getCoinsForPosition(entry.position);
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between px-3 sm:px-4 py-2 text-xs sm:text-sm ${
                      entry.isPlayer ? 'bg-rose-500/15 text-white font-semibold' : 'text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      <span className="font-mono-num w-7 sm:w-8 text-xs font-bold text-slate-400">
                        {getOrdinal(entry.position)}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: entry.carColor }}
                      />
                      <span className="truncate">
                        {entry.name}{' '}
                        <span className="text-xs text-slate-400 font-normal hidden sm:inline">
                          · {entry.carName} (Tier {entry.carTier})
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center gap-3 sm:gap-4 shrink-0 font-mono-num text-xs">
                      {payout > 0 && (
                        <span className="text-amber-400 font-semibold">
                          +{payout.toLocaleString()}
                        </span>
                      )}
                      <span className="text-slate-400 w-12 sm:w-14 text-right">
                        {entry.finishTimeSec.toFixed(2)}s
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 sm:mt-6 flex flex-wrap items-center justify-end gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handleExit}
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Wrench className="w-4 h-4" /> Garage
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Retry Stage
              </button>
              {raceResult.playerPosition <= 3 && raceResult.levelNumber < 20 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    onNextLevel(raceResult.levelNumber + 1);
                  }}
                  className="min-h-[44px] px-6 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Next: Stage {raceResult.levelNumber + 1} <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
