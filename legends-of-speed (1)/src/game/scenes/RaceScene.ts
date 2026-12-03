import Phaser from 'phaser';
import { soundEngine } from '../../audio/soundEngine';
import { RaceFinishEntry, RaceResult } from '../../types/game';
import { RaceSessionConfig, TouchInputState } from '../RaceEventBus';
import {
  drawCinematicAtmosphere,
  drawHeadlightBeams,
  drawHorizon,
  drawPolygon,
  drawRaceCarSprite,
  drawRoadProp,
  drawWeatherOverlay,
} from '../RoadRenderer';
import {
  buildTrack,
  BuiltTrack,
  CAMERA_HEIGHT,
  CAMERA_LAG_Z,
  createScaledOpponents,
  DRAW_DISTANCE,
  OpponentState,
  Particle,
  projectPoint,
  VISUAL_ROAD_WIDTH,
  VISUAL_SEG_LEN,
} from '../trackBuilder';

interface RaceSceneInitData {
  sessionConfig: RaceSessionConfig;
  eventBus: Phaser.Events.EventEmitter;
}

function getOrdinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export class RaceScene extends Phaser.Scene {
  private sessionConfig!: RaceSessionConfig;
  private eventBus!: Phaser.Events.EventEmitter;

  private frameTex!: Phaser.Textures.CanvasTexture;
  private viewportImage!: Phaser.GameObjects.Image;
  private asphaltPattern: CanvasPattern | null = null;

  private viewWidth = 1280;
  private viewHeight = 720;
  private dpr = 1;
  private isMobile = false;

  private built!: BuiltTrack;
  private opponents: OpponentState[] = [];
  private particles: Particle[] = [];

  private maxVisualSpeedZ = 100;
  private playerZ = 0;
  private playerX = 0;
  private playerSpeedZ = 0;
  private nitro = 100;
  private padBoostTimer = 0;
  private lastBoostSegIndex = -99;
  private boostPadsHit = 0;
  private skyOffset = 0;
  private steerVisual = 0;
  private recoilOffset = 0;
  private recoilVel = 0;
  private topSpeedReachedKmh = 0;
  private overtakesCount = 0;
  private bestPositionSoFar = 8;
  private prevPosition = 8;
  private calloutBannerText: string | null = null;
  private calloutBannerTimer = 0;

  private countdownTimer = 2.7;
  private lastBeepStep = 4;
  private goBannerTimer = 0;
  private raceElapsedSec = 0;
  private finished = false;
  private paused = false;
  private autoGas = false;
  private lastHudSync = 0;

  private touchInput: Required<TouchInputState> = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
  };

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private keySpace?: Phaser.Input.Keyboard.Key;
  private keyShift?: Phaser.Input.Keyboard.Key;

  private onPauseToggleEvt?: (paused: boolean) => void;
  private onAutoGasEvt?: (enabled: boolean) => void;
  private onTouchEvt?: (patch: TouchInputState) => void;
  private onResizeEvt?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super({ key: 'RaceScene' });
  }

  public init(data: RaceSceneInitData): void {
    this.sessionConfig = data.sessionConfig;
    this.eventBus = data.eventBus;
  }

  public create(): void {
    const { car, track, level } = this.sessionConfig;

    this.built = buildTrack(track, car.tier, level);
    this.opponents = createScaledOpponents(
      car.tier,
      this.built.startVisualZ,
      this.built.raceVisualSpan,
      level
    );
    this.particles = [];

    this.maxVisualSpeedZ = (car.topSpeedKmh / 3.6) / this.built.metersPerVisualZ;
    this.playerZ = this.built.startVisualZ;
    this.playerX = 0;
    this.playerSpeedZ = 0;
    this.nitro = 100;
    this.padBoostTimer = 0;
    this.lastBoostSegIndex = -99;
    this.boostPadsHit = 0;
    this.skyOffset = 0;
    this.steerVisual = 0;
    this.recoilOffset = 0;
    this.recoilVel = 0;
    this.topSpeedReachedKmh = 0;
    this.overtakesCount = 0;
    this.bestPositionSoFar = 8;
    this.prevPosition = 8;
    this.calloutBannerText = null;
    this.calloutBannerTimer = 0;

    this.countdownTimer = 2.7;
    this.lastBeepStep = 4;
    this.goBannerTimer = 0;
    this.raceElapsedSec = 0;
    this.finished = false;
    this.paused = false;
    this.lastHudSync = 0;
    this.touchInput = { up: false, down: false, left: false, right: false, boost: false };

    this.viewWidth = Math.max(320, this.scale.width || 1280);
    this.viewHeight = Math.max(240, this.scale.height || 720);
    this.isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      this.viewWidth < 900;
    this.dpr = this.isMobile && this.viewWidth * this.viewHeight > 320000 ? 0.85 : 1;

    if (this.textures.exists('race-viewport')) {
      this.frameTex = this.textures.get('race-viewport') as Phaser.Textures.CanvasTexture;
      this.frameTex.setSize(
        Math.floor(this.viewWidth * this.dpr),
        Math.floor(this.viewHeight * this.dpr)
      );
    } else {
      const created = this.textures.createCanvas(
        'race-viewport',
        Math.floor(this.viewWidth * this.dpr),
        Math.floor(this.viewHeight * this.dpr)
      );
      if (!created) return;
      this.frameTex = created;
    }

    const grainTex = this.textures.get('asphalt-grain');
    if (grainTex) {
      const src = grainTex.getSourceImage() as HTMLCanvasElement | HTMLImageElement;
      this.asphaltPattern = this.frameTex.getContext().createPattern(src, 'repeat');
    }

    this.viewportImage = this.add
      .image(this.viewWidth / 2, this.viewHeight / 2, 'race-viewport')
      .setOrigin(0.5, 0.5)
      .setDisplaySize(this.viewWidth, this.viewHeight);

    this.cameras.main.centerOn(this.viewWidth / 2, this.viewHeight / 2);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyShift = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);

      this.input.keyboard.on('keydown-P', () => {
        if (!this.finished) {
          this.eventBus.emit('request-pause-toggle');
        }
      });
      this.input.keyboard.on('keydown-ESC', () => {
        if (!this.finished) {
          this.eventBus.emit('request-pause-toggle');
        }
      });
    }

    this.onPauseToggleEvt = (nextPaused: boolean) => {
      this.paused = nextPaused;
      if (nextPaused) {
        this.touchInput = { up: false, down: false, left: false, right: false, boost: false };
        soundEngine.updateEngine(car, 0, false, false, 0, 0);
      }
    };
    this.onAutoGasEvt = (enabled: boolean) => {
      this.autoGas = enabled;
    };
    this.onTouchEvt = (patch: TouchInputState) => {
      this.touchInput = { ...this.touchInput, ...patch };
    };
    this.onResizeEvt = (gameSize: Phaser.Structs.Size) => {
      this.handleResize(gameSize.width, gameSize.height);
    };

    this.eventBus.on('set-paused', this.onPauseToggleEvt);
    this.eventBus.on('set-autogas', this.onAutoGasEvt);
    this.eventBus.on('touch-input', this.onTouchEvt);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResizeEvt);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      soundEngine.stopEngine();
      if (this.onPauseToggleEvt) this.eventBus.off('set-paused', this.onPauseToggleEvt);
      if (this.onAutoGasEvt) this.eventBus.off('set-autogas', this.onAutoGasEvt);
      if (this.onTouchEvt) this.eventBus.off('touch-input', this.onTouchEvt);
      if (this.onResizeEvt) this.scale.off(Phaser.Scale.Events.RESIZE, this.onResizeEvt);
    });

    soundEngine.unlock();
    soundEngine.startEngine(car);
    this.syncHud(performance.now(), 3, '3', 8, false, false, false);
  }

  private handleResize(w: number, h: number): void {
    const nextW = Math.max(320, w);
    const nextH = Math.max(240, h);
    this.viewWidth = nextW;
    this.viewHeight = nextH;
    this.isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      nextW < 900;
    this.dpr = this.isMobile && nextW * nextH > 320000 ? 0.85 : 1;

    if (this.frameTex) {
      this.frameTex.setSize(Math.floor(nextW * this.dpr), Math.floor(nextH * this.dpr));
      const grainTex = this.textures.get('asphalt-grain');
      if (grainTex) {
        const src = grainTex.getSourceImage() as HTMLCanvasElement | HTMLImageElement;
        this.asphaltPattern = this.frameTex.getContext().createPattern(src, 'repeat');
      }
    }
    if (this.viewportImage) {
      this.viewportImage.setPosition(nextW / 2, nextH / 2);
      this.viewportImage.setDisplaySize(nextW, nextH);
    }
    this.cameras.main.centerOn(nextW / 2, nextH / 2);
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    spreadX: number,
    vyBase: number
  ): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * spreadX,
        y,
        vx: (Math.random() - 0.5) * 90,
        vy: vyBase + (Math.random() - 0.5) * 40,
        life: 0.25 + Math.random() * 0.22,
        maxLife: 0.47,
        size: 2.5 + Math.random() * 3.5,
        color,
      });
    }
  }

  public update(time: number, delta: number): void {
    if (!this.frameTex) return;
    const dt = Math.min(0.05, Math.max(0.001, delta / 1000));
    const { car, track, level } = this.sessionConfig;
    const { segments, startVisualZ, finishVisualZ, raceVisualSpan, metersPerVisualZ } = this.built;
    const width = this.viewWidth;
    const height = this.viewHeight;

    let currentPosition = this.bestPositionSoFar;
    let countdownStep = -1;
    let countdownLabel: string | null = null;
    let boosting = false;
    let drafting = false;

    if (!this.paused) {
      let isRacing = false;
      if (this.countdownTimer > 0) {
        this.countdownTimer -= dt;
        const step = Math.ceil(this.countdownTimer / 0.9);
        if (step < this.lastBeepStep && step >= 1) {
          this.lastBeepStep = step;
          soundEngine.playCountdownBeep(false);
        }
        countdownStep = Math.max(1, step);
        countdownLabel = String(countdownStep);
        if (this.countdownTimer <= 0) {
          soundEngine.playCountdownBeep(true);
          this.goBannerTimer = 0.85;
          countdownStep = 0;
          countdownLabel = 'GO!';
        }
      } else {
        isRacing = true;
        if (this.goBannerTimer > 0) {
          this.goBannerTimer -= dt;
          countdownStep = 0;
          countdownLabel = 'GO!';
        }
      }

      const upPressed = Boolean(this.cursors?.up.isDown || this.keyW?.isDown || this.touchInput.up);
      const downPressed = Boolean(
        this.cursors?.down.isDown || this.keyS?.isDown || this.touchInput.down
      );
      const leftPressed = Boolean(
        this.cursors?.left.isDown || this.keyA?.isDown || this.touchInput.left
      );
      const rightPressed = Boolean(
        this.cursors?.right.isDown || this.keyD?.isDown || this.touchInput.right
      );
      const boostPressed = Boolean(
        this.keySpace?.isDown || this.keyShift?.isDown || this.touchInput.boost
      );

      const throttle = isRacing && !downPressed && (upPressed || this.autoGas);
      const braking = isRacing && downPressed;
      const steerInput = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);

      this.steerVisual += (steerInput - this.steerVisual) * Math.min(1, dt * 11);

      if (isRacing && !this.finished) {
        for (const opp of this.opponents) {
          const dz = opp.z - this.playerZ;
          if (dz > 140 && dz < 920 && Math.abs(opp.x - this.playerX) < 0.34) {
            drafting = true;
            break;
          }
        }
      }

      if (this.padBoostTimer > 0) {
        this.padBoostTimer = Math.max(0, this.padBoostTimer - dt);
      }

      boosting =
        isRacing &&
        !this.finished &&
        boostPressed &&
        this.nitro > 2 &&
        (throttle || this.playerSpeedZ > this.maxVisualSpeedZ * 0.25);

      if (boosting) {
        const drainPerSec = 100 / car.nitroDurationSec;
        this.nitro = Math.max(0, this.nitro - drainPerSec * dt);
      } else if (isRacing && !this.finished) {
        const rechargeRate = drafting ? 18 : 7.5;
        this.nitro = Math.min(100, this.nitro + rechargeRate * dt);
      }

      const playerSegIdx = Math.min(
        segments.length - 1,
        Math.max(0, Math.floor(this.playerZ / VISUAL_SEG_LEN))
      );
      const currentSeg = segments[playerSegIdx];

      if (isRacing && !this.finished && currentSeg.boostPad) {
        const pad = currentSeg.boostPad;
        if (
          Math.abs(this.playerX - pad.laneX) <= pad.halfWidth + 0.14 &&
          Math.abs(playerSegIdx - this.lastBoostSegIndex) > 5
        ) {
          this.lastBoostSegIndex = playerSegIdx;
          this.padBoostTimer = 1.15;
          this.boostPadsHit += 1;
          this.nitro = Math.min(100, this.nitro + 18);
          this.playerSpeedZ = Math.max(this.playerSpeedZ, this.maxVisualSpeedZ * 1.18);
          soundEngine.playBoostPad();
          this.calloutBannerText = 'TURBO PAD · +SPEED & NITRO';
          this.calloutBannerTimer = 1.1;
          this.cameras.main.flash(140, 56, 189, 248, false);
        }
      }

      const draftBoostMult = drafting ? 1.06 : 1.0;
      const nitroBoostMult = boosting ? car.nitroMultiplier : 1.0;
      const padBoostMult = this.padBoostTimer > 0 ? 1.16 : 1.0;
      const offRoad = Math.abs(this.playerX) > 1.02;
      const rainSlipMult = level.weather === 'rain' ? 0.94 : level.weather === 'snow' ? 0.91 : 1.0;

      const effectiveMaxSpeedZ =
        this.maxVisualSpeedZ * draftBoostMult * nitroBoostMult * padBoostMult * (offRoad ? 0.62 : 1.0);

      if (isRacing && !this.finished) {
        this.raceElapsedSec += dt;

        const accelRate =
          this.maxVisualSpeedZ *
          0.72 *
          car.accelFactor *
          (boosting || this.padBoostTimer > 0 ? 1.65 : 1.0);
        if (throttle || boosting || this.padBoostTimer > 0) {
          this.playerSpeedZ += accelRate * dt;
        } else if (braking) {
          this.playerSpeedZ -= this.maxVisualSpeedZ * 1.2 * dt;
        } else {
          this.playerSpeedZ -= this.maxVisualSpeedZ * 0.22 * dt;
        }

        if (offRoad && this.playerSpeedZ > effectiveMaxSpeedZ) {
          this.playerSpeedZ -= this.maxVisualSpeedZ * 0.85 * dt;
        }
        this.playerSpeedZ = Math.max(0, Math.min(effectiveMaxSpeedZ, this.playerSpeedZ));

        const speedRatio = this.playerSpeedZ / this.maxVisualSpeedZ;
        const steerSpeed =
          (1.62 + car.gripFactor * 0.58) * rainSlipMult * Math.min(1.05, 0.36 + speedRatio);
        this.playerX += steerInput * steerSpeed * dt;

        const centrifugalPull =
          (currentSeg.curve * speedRatio * speedRatio * 0.5) / (car.gripFactor * rainSlipMult);
        this.playerX -= centrifugalPull * dt;
        this.playerX = Math.max(-1.8, Math.min(1.8, this.playerX));

        this.playerZ = Math.min(
          segments[segments.length - 10].p1.world.z,
          this.playerZ + this.playerSpeedZ * dt
        );
        this.skyOffset += currentSeg.curve * speedRatio * dt * 24;

        const speedKmh = this.playerSpeedZ * metersPerVisualZ * 3.6;
        if (speedKmh > this.topSpeedReachedKmh) this.topSpeedReachedKmh = speedKmh;

        if (offRoad && speedRatio > 0.25 && Math.random() < 0.6) {
          this.spawnParticles(
            width / 2 + (Math.random() - 0.5) * 90,
            height * 0.9,
            2,
            track.biome === 'canyon' ? '#F59E0B' : '#94A3B8',
            70,
            -45
          );
        } else if (level.weather === 'rain' && speedRatio > 0.42 && Math.random() < 0.45) {
          this.spawnParticles(
            width / 2 + (Math.random() < 0.5 ? -54 : 54),
            height * 0.91,
            1,
            'rgba(203, 213, 225, 0.42)',
            18,
            -32
          );
        }

        const screech = Math.abs(steerInput) * Math.abs(currentSeg.curve) * 0.16 * speedRatio;
        soundEngine.updateEngine(
          car,
          speedRatio,
          throttle,
          boosting || this.padBoostTimer > 0,
          Math.min(1, screech),
          offRoad && speedRatio > 0.2 ? speedRatio * 0.9 : 0
        );
      } else if (this.finished) {
        this.playerSpeedZ = Math.max(0, this.playerSpeedZ - this.maxVisualSpeedZ * 0.35 * dt);
        this.playerZ = Math.min(
          segments[segments.length - 10].p1.world.z,
          this.playerZ + this.playerSpeedZ * dt
        );
        soundEngine.updateEngine(car, this.playerSpeedZ / this.maxVisualSpeedZ, false, false, 0, 0);
      } else {
        const rev = upPressed ? 0.52 : 0.05;
        soundEngine.updateEngine(car, rev, upPressed, false, 0, 0);
      }

      if (isRacing) {
        const underpoweredDeficit = Math.max(0, level.opponentBaseTier - car.tier);
        for (let i = 0; i < this.opponents.length; i++) {
          const opp = this.opponents[i];
          if (opp.finished) {
            opp.z = Math.min(
              segments[segments.length - 10].p1.world.z,
              opp.z + opp.speedZ * 0.5 * dt
            );
            continue;
          }

          const oppMaxZ = (opp.car.topSpeedKmh / 3.6) / metersPerVisualZ;
          const oppSegIdx = Math.min(
            segments.length - 1,
            Math.max(0, Math.floor(opp.z / VISUAL_SEG_LEN))
          );
          const oppSeg = segments[oppSegIdx];

          const curveDrag = 1 - Math.min(0.11, Math.abs(oppSeg.curve) * 0.018);
          const distDelta = (opp.z - this.playerZ) / raceVisualSpan;
          let rubberBand = 1.0;
          if (distDelta > 0.14) {
            rubberBand = Math.min(1.0, 0.94 + underpoweredDeficit * 0.02);
          } else if (distDelta < -0.12) {
            rubberBand = 1.045;
          }

          const desiredSpeedZ = oppMaxZ * opp.paceFactor * curveDrag * rubberBand;
          opp.speedZ += (desiredSpeedZ - opp.speedZ) * Math.min(1, dt * 1.8);
          opp.z += opp.speedZ * dt;

          const oppKmh = opp.speedZ * metersPerVisualZ * 3.6;
          if (oppKmh > opp.topSpeedKmh) opp.topSpeedKmh = oppKmh;

          if (Math.random() < 0.015) {
            const apexBias = Math.abs(oppSeg.curve) > 1.5 ? Math.sign(oppSeg.curve) * 0.42 : 0;
            opp.targetX = Math.max(-0.72, Math.min(0.72, apexBias + (Math.random() - 0.5) * 0.7));
          }
          for (let j = 0; j < this.opponents.length; j++) {
            if (i === j) continue;
            const other = this.opponents[j];
            const dz = other.z - opp.z;
            if (dz > 0 && dz < 480 && Math.abs(other.x - opp.x) < 0.34) {
              opp.targetX = other.x > 0 ? -0.58 : 0.58;
            }
          }
          opp.x += (opp.targetX - opp.x) * Math.min(1, dt * 2.2);

          if (opp.z >= finishVisualZ) {
            opp.finished = true;
            opp.finishTimeSec = this.raceElapsedSec;
          }
        }
      }

      if (isRacing && !this.finished) {
        for (const opp of this.opponents) {
          const dz = Math.abs(opp.z - this.playerZ);
          const dx = Math.abs(opp.x - this.playerX);
          if (dz < 145 && dx < 0.32) {
            const pushSign = this.playerX >= opp.x ? 1 : -1;
            this.playerX += pushSign * 0.16;
            opp.x -= pushSign * 0.1;
            this.playerSpeedZ = Math.max(this.maxVisualSpeedZ * 0.28, this.playerSpeedZ * 0.84);
            opp.speedZ *= 0.92;
            this.recoilVel = 18;
            this.cameras.main.shake(150, 0.0075);
            soundEngine.playCollision(0.85);
            this.spawnParticles(
              width / 2 + pushSign * 28,
              height * 0.85,
              8,
              '#FDE047',
              40,
              -70
            );
          }
        }
      }

      this.recoilVel += -this.recoilOffset * 180 * dt;
      this.recoilVel *= Math.exp(-12 * dt);
      this.recoilOffset += this.recoilVel * dt;

      const aheadCount = this.opponents.filter((o) =>
        o.finished ? true : o.z > this.playerZ
      ).length;
      currentPosition = this.finished ? this.bestPositionSoFar : aheadCount + 1;

      if (isRacing && !this.finished) {
        if (currentPosition < this.prevPosition) {
          this.overtakesCount += this.prevPosition - currentPosition;
          soundEngine.playOvertakeChime(currentPosition);
          this.calloutBannerText = `OVERTAKE · ${getOrdinal(currentPosition)} PLACE`;
          this.calloutBannerTimer = 1.25;
        }
        this.prevPosition = currentPosition;
        this.bestPositionSoFar = currentPosition;
      }

      if (this.calloutBannerTimer > 0) {
        this.calloutBannerTimer -= dt;
        if (this.calloutBannerTimer <= 0) this.calloutBannerText = null;
      }

      if (!this.finished && this.playerZ >= finishVisualZ) {
        this.finished = true;
        const playerFinalPos =
          this.opponents.filter((o) => o.finished || o.z >= finishVisualZ).length + 1;
        this.bestPositionSoFar = playerFinalPos;
        const playerFinishTime = this.raceElapsedSec;

        const entries: RaceFinishEntry[] = [
          {
            id: 'player',
            name: 'You',
            isPlayer: true,
            carName: car.name,
            carTier: car.tier,
            carColor: car.primaryColor,
            position: playerFinalPos,
            finishTimeSec: playerFinishTime,
            topSpeedReachedKmh: Math.round(this.topSpeedReachedKmh),
          },
          ...this.opponents.map((opp) => {
            const remainingZ = Math.max(0, finishVisualZ - opp.z);
            const estTime = opp.finished
              ? opp.finishTimeSec
              : playerFinishTime + remainingZ / Math.max(opp.speedZ, this.maxVisualSpeedZ * 0.65);
            return {
              id: opp.id,
              name: opp.name,
              isPlayer: false,
              carName: opp.car.name,
              carTier: opp.car.tier,
              carColor: opp.color,
              position: 0,
              finishTimeSec: estTime,
              topSpeedReachedKmh: Math.round(opp.topSpeedKmh),
            };
          }),
        ];

        entries.sort((a, b) => a.finishTimeSec - b.finishTimeSec);
        entries.forEach((e, idx) => {
          e.position = idx + 1;
        });

        const coinsEarned =
          playerFinalPos === 1 ? 1200 : playerFinalPos === 2 ? 800 : playerFinalPos === 3 ? 500 : 0;
        const starsEarned =
          playerFinalPos === 1 ? 3 : playerFinalPos === 2 ? 2 : playerFinalPos === 3 ? 1 : 0;
        const unlockedNextLevel =
          playerFinalPos <= 3 && level.levelNumber < 20 ? level.levelNumber + 1 : null;

        const result: RaceResult = {
          levelNumber: level.levelNumber,
          levelName: level.name,
          trackId: track.id,
          trackName: track.name,
          playerPosition: playerFinalPos,
          starsEarned,
          coinsEarned,
          unlockedNextLevel,
          finishTimeSec: playerFinishTime,
          topSpeedReachedKmh: Math.round(this.topSpeedReachedKmh),
          overtakesCount: this.overtakesCount,
          boostPadsHit: this.boostPadsHit,
          standings: entries,
        };

        this.cameras.main.flash(220, 255, 255, 255, false);
        soundEngine.stopEngine();
        soundEngine.playRaceFinish(playerFinalPos);
        this.sessionConfig.onRaceFinish(result);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      // Smooth Phaser camera FOV zoom during Nitro / Turbo Pad
      const targetZoom = boosting || this.padBoostTimer > 0 ? 1.032 : 1.0;
      const currentZoom = this.cameras.main.zoom;
      this.cameras.main.setZoom(currentZoom + (targetZoom - currentZoom) * Math.min(1, dt * 7));

      const downHeld = downPressed && this.playerSpeedZ > 20;
      const hudIntervalMs = this.isMobile ? 90 : 60;
      if (time - this.lastHudSync > hudIntervalMs) {
        this.syncHud(
          time,
          countdownStep,
          countdownLabel,
          currentPosition,
          boosting,
          this.padBoostTimer > 0,
          drafting
        );
      }

      this.renderFrame(time, downHeld, boosting || this.padBoostTimer > 0);
    } else {
      this.renderFrame(time, false, false);
    }
  }

  private syncHud(
    now: number,
    countdownStep: number,
    countdownLabel: string | null,
    position: number,
    boosting: boolean,
    padBoosting: boolean,
    drafting: boolean
  ): void {
    this.lastHudSync = now;
    const { car } = this.sessionConfig;
    const { startVisualZ, finishVisualZ, raceVisualSpan, targetMeters, metersPerVisualZ } = this.built;

    const speedKmh = Math.round(this.playerSpeedZ * metersPerVisualZ * 3.6);
    const speedRatio = this.playerSpeedZ / this.maxVisualSpeedZ;
    const scaledGear = Math.min(car.gears - 0.01, speedRatio * car.gears);
    const gear = Math.max(1, Math.floor(scaledGear) + 1);
    const rpmNorm = speedRatio < 0.02 ? 0.14 : Math.min(1, 0.28 + (scaledGear % 1) * 0.72);
    const distRemainingM = Math.max(
      0,
      Math.round((finishVisualZ - this.playerZ) * metersPerVisualZ)
    );
    const progressPct = Math.min(
      100,
      Math.max(0, ((this.playerZ - startVisualZ) / raceVisualSpan) * 100)
    );

    const racerMinimapNorms = [
      ...this.opponents.map((o) => ({
        norm: Math.min(1, Math.max(0, (o.z - startVisualZ) / raceVisualSpan)),
        isPlayer: false,
        color: o.color,
      })),
      {
        norm: Math.min(1, Math.max(0, (this.playerZ - startVisualZ) / raceVisualSpan)),
        isPlayer: true,
        color: '#FFFFFF',
      },
    ];

    this.sessionConfig.onHudUpdate({
      position,
      speedKmh,
      gear,
      rpmNorm,
      nitroPct: Math.round(this.nitro),
      boosting,
      padBoosting,
      drafting,
      distanceRemainingM: distRemainingM,
      totalDistanceM: targetMeters,
      progressPct,
      elapsedSec: this.raceElapsedSec,
      countdownStep,
      countdownLabel,
      calloutBanner: this.calloutBannerText,
      racerMinimapNorms,
    });
  }

  private renderFrame(nowMs: number, braking: boolean, isBoostingNow: boolean): void {
    const ctx = this.frameTex.getContext();
    const width = this.viewWidth;
    const height = this.viewHeight;
    const dpr = this.dpr;
    const { car, track, level } = this.sessionConfig;
    const { segments } = this.built;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cameraZ = Math.max(0, this.playerZ - CAMERA_LAG_Z);
    const camSegIdx = Math.min(
      segments.length - 2,
      Math.max(0, Math.floor(cameraZ / VISUAL_SEG_LEN))
    );
    const camSeg = segments[camSegIdx];
    const camPercent = (cameraZ % VISUAL_SEG_LEN) / VISUAL_SEG_LEN;

    const playerSegIdx = Math.min(
      segments.length - 2,
      Math.max(0, Math.floor(this.playerZ / VISUAL_SEG_LEN))
    );
    const playerSeg = segments[playerSegIdx];
    const playerPercent = (this.playerZ % VISUAL_SEG_LEN) / VISUAL_SEG_LEN;
    const playerY =
      playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPercent;

    const horizonY = height * 0.45 + this.recoilOffset * 0.25;
    drawHorizon(ctx, width, height, horizonY, track, this.skyOffset, nowMs / 1000, this.isMobile);

    let curveToPlayer = 0;
    let tmpDx = -(camSeg.curve * camPercent);
    for (let k = camSegIdx; k < playerSegIdx; k++) {
      curveToPlayer += tmpDx;
      tmpDx += segments[k].curve;
    }

    const cameraBaseX = this.playerX * VISUAL_ROAD_WIDTH + curveToPlayer * 0.72;
    const cameraBaseY = playerY + CAMERA_HEIGHT + this.recoilOffset * 6;

    let maxY = height;
    let curveAccum = 0;
    let dx = -(camSeg.curve * camPercent);

    const drawDist = this.isMobile ? 115 : Math.min(175, DRAW_DISTANCE);
    const asphaltLimit = this.isMobile ? 0 : 28;
    const grooveLimit = this.isMobile ? 28 : 70;
    const visibleStart = camSegIdx;
    const visibleEnd = Math.min(segments.length - 1, camSegIdx + drawDist);

    for (let n = visibleStart; n < visibleEnd; n++) {
      const seg = segments[n];
      projectPoint(seg.p1, cameraBaseX - curveAccum, cameraBaseY, cameraZ, width, height);
      projectPoint(seg.p2, cameraBaseX - curveAccum - dx, cameraBaseY, cameraZ, width, height);

      curveAccum += dx;
      dx += seg.curve;
      seg.clip = maxY;

      if (
        seg.p1.camera.z <= 40 ||
        seg.p2.screen.y >= seg.p1.screen.y ||
        seg.p2.screen.y >= maxY
      ) {
        continue;
      }

      const x1 = seg.p1.screen.x;
      const y1 = seg.p1.screen.y + 0.85;
      const w1 = seg.p1.screen.w;
      const x2 = seg.p2.screen.x;
      const y2 = seg.p2.screen.y;
      const w2 = seg.p2.screen.w;

      ctx.fillStyle = seg.color.grass;
      ctx.fillRect(0, y2, width, y1 - y2);

      const v1 = w1 * 1.24;
      const v2 = w2 * 1.24;
      drawPolygon(
        ctx,
        x1 - v1,
        y1,
        x1 + v1,
        y1,
        x2 + v2,
        y2,
        x2 - v2,
        y2,
        'rgba(30, 35, 42, 0.55)'
      );

      const r1 = w1 * 1.13;
      const r2 = w2 * 1.13;
      drawPolygon(ctx, x1 - r1, y1, x1 + r1, y1, x2 + r2, y2, x2 - r2, y2, seg.color.rumble);

      if (seg.hasGuardrailLeft) {
        const g1 = w1 * 1.24;
        const g2 = w2 * 1.24;
        const gh1 = w1 * 0.085;
        const gh2 = w2 * 0.085;
        drawPolygon(ctx, x1 - g1, y1, x1 - g1, y1 - gh1, x2 - g2, y2 - gh2, x2 - g2, y2, '#94A3B8');
        drawPolygon(
          ctx,
          x1 - g1,
          y1 - gh1 * 0.35,
          x1 - g1,
          y1 - gh1 * 0.72,
          x2 - g2,
          y2 - gh2 * 0.72,
          x2 - g2,
          y2 - gh2 * 0.35,
          '#CBD5E1'
        );
        if (seg.index % 3 === 0) {
          drawPolygon(
            ctx,
            x1 - g1 - w1 * 0.02,
            y1,
            x1 - g1,
            y1,
            x2 - g2,
            y2 - gh2,
            x2 - g2 - w2 * 0.02,
            y2 - gh2,
            '#475569'
          );
        }
      }
      if (seg.hasGuardrailRight) {
        const g1 = w1 * 1.24;
        const g2 = w2 * 1.24;
        const gh1 = w1 * 0.085;
        const gh2 = w2 * 0.085;
        drawPolygon(ctx, x1 + g1, y1, x1 + g1, y1 - gh1, x2 + g2, y2 - gh2, x2 + g2, y2, '#94A3B8');
        drawPolygon(
          ctx,
          x1 + g1,
          y1 - gh1 * 0.35,
          x1 + g1,
          y1 - gh1 * 0.72,
          x2 + g2,
          y2 - gh2 * 0.72,
          x2 + g2,
          y2 - gh2 * 0.35,
          '#CBD5E1'
        );
        if (seg.index % 3 === 0) {
          drawPolygon(
            ctx,
            x1 + g1,
            y1,
            x1 + g1 + w1 * 0.02,
            y1,
            x2 + g2 + w2 * 0.02,
            y2 - gh2,
            x2 + g2,
            y2 - gh2,
            '#475569'
          );
        }
      }

      drawPolygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.color.road);

      if (this.asphaltPattern && n - visibleStart < asphaltLimit) {
        ctx.fillStyle = this.asphaltPattern;
        ctx.beginPath();
        ctx.moveTo(x1 - w1, y1);
        ctx.lineTo(x1 + w1, y1);
        ctx.lineTo(x2 + w2, y2);
        ctx.lineTo(x2 - w2, y2);
        ctx.closePath();
        ctx.fill();
      }

      // Batched road edge shadows
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.moveTo(x1 - w1, y1);
      ctx.lineTo(x1 - w1 * 0.92, y1);
      ctx.lineTo(x2 - w2 * 0.92, y2);
      ctx.lineTo(x2 - w2, y2);
      ctx.closePath();
      ctx.moveTo(x1 + w1 * 0.92, y1);
      ctx.lineTo(x1 + w1, y1);
      ctx.lineTo(x2 + w2, y2);
      ctx.lineTo(x2 + w2 * 0.92, y2);
      ctx.closePath();
      ctx.fill();

      // Batched tire grooves (single path instead of 6 separate polygons + closures)
      if (n - visibleStart < grooveLimit) {
        ctx.fillStyle =
          level.weather === 'rain' || level.weather === 'night'
            ? 'rgba(148, 163, 184, 0.085)'
            : 'rgba(10, 12, 16, 0.24)';
        ctx.beginPath();
        const laneCenters = [-0.66, 0, 0.66];
        for (let l = 0; l < 3; l++) {
          const lc = laneCenters[l];
          for (let wSide = -1; wSide <= 1; wSide += 2) {
            const c = lc + wSide * 0.1;
            const ca = c - 0.04;
            const cb = c + 0.04;
            ctx.moveTo(x1 + ca * w1, y1);
            ctx.lineTo(x1 + cb * w1, y1);
            ctx.lineTo(x2 + cb * w2, y2);
            ctx.lineTo(x2 + ca * w2, y2);
            ctx.closePath();
          }
        }
        ctx.fill();
      }

      if (level.weather === 'rain' || level.weather === 'night') {
        drawPolygon(
          ctx,
          x1 - w1 * 0.28,
          y1,
          x1 + w1 * 0.28,
          y1,
          x2 + w2 * 0.28,
          y2,
          x2 - w2 * 0.28,
          y2,
          level.weather === 'rain' ? 'rgba(186, 230, 253, 0.075)' : 'rgba(251, 191, 36, 0.05)'
        );
      }

      // Batched left & right edge lines
      const e1 = w1 * 0.032;
      const e2 = w2 * 0.032;
      ctx.fillStyle = seg.color.edgeLine;
      ctx.beginPath();
      ctx.moveTo(x1 - w1 * 0.96, y1);
      ctx.lineTo(x1 - w1 * 0.96 + e1, y1);
      ctx.lineTo(x2 - w2 * 0.96 + e2, y2);
      ctx.lineTo(x2 - w2 * 0.96, y2);
      ctx.closePath();
      ctx.moveTo(x1 + w1 * 0.96 - e1, y1);
      ctx.lineTo(x1 + w1 * 0.96, y1);
      ctx.lineTo(x2 + w2 * 0.96, y2);
      ctx.lineTo(x2 + w2 * 0.96 - e2, y2);
      ctx.closePath();
      ctx.fill();

      if (seg.isFinishLine) {
        const sq = 10;
        for (let c = 0; c < sq; c++) {
          const tA = -1 + (c / sq) * 2;
          const tB = -1 + ((c + 1) / sq) * 2;
          const col = (c + seg.index) % 2 === 0 ? '#FFFFFF' : '#09090B';
          drawPolygon(
            ctx,
            x1 + tA * w1 * 0.92,
            y1,
            x1 + tB * w1 * 0.92,
            y1,
            x2 + tB * w2 * 0.92,
            y2,
            x2 + tA * w2 * 0.92,
            y2,
            col
          );
        }
      } else if (seg.color.lane) {
        const l1 = w1 * 0.025;
        const l2 = w2 * 0.025;
        ctx.fillStyle = seg.color.lane;
        ctx.beginPath();
        ctx.moveTo(x1 - w1 * 0.34 - l1, y1);
        ctx.lineTo(x1 - w1 * 0.34 + l1, y1);
        ctx.lineTo(x2 - w2 * 0.34 + l2, y2);
        ctx.lineTo(x2 - w2 * 0.34 - l2, y2);
        ctx.closePath();
        ctx.moveTo(x1 + w1 * 0.34 - l1, y1);
        ctx.lineTo(x1 + w1 * 0.34 + l1, y1);
        ctx.lineTo(x2 + w2 * 0.34 + l2, y2);
        ctx.lineTo(x2 + w2 * 0.34 - l2, y2);
        ctx.closePath();
        ctx.fill();
      }

      if (seg.boostPad) {
        const pad = seg.boostPad;
        const pLeft1 = x1 + (pad.laneX - pad.halfWidth) * w1;
        const pRight1 = x1 + (pad.laneX + pad.halfWidth) * w1;
        const pLeft2 = x2 + (pad.laneX - pad.halfWidth) * w2;
        const pRight2 = x2 + (pad.laneX + pad.halfWidth) * w2;
        const padColor =
          seg.index % 2 === 0 ? 'rgba(14, 165, 233, 0.85)' : 'rgba(245, 158, 11, 0.9)';
        drawPolygon(ctx, pLeft1, y1, pRight1, y1, pRight2, y2, pLeft2, y2, padColor);
        const mid1 = x1 + pad.laneX * w1;
        const mid2 = x2 + pad.laneX * w2;
        drawPolygon(
          ctx,
          pLeft1 + (pRight1 - pLeft1) * 0.25,
          y1,
          mid1,
          y1 - (y1 - y2) * 0.3,
          pRight1 - (pRight1 - pLeft1) * 0.25,
          y1,
          mid2,
          y2,
          '#FFFFFF'
        );
      }

      const distNorm = (n - visibleStart) / drawDist;
      if (distNorm > 0.52 && y1 - y2 >= 0.4) {
        ctx.fillStyle = track.fogColor;
        ctx.globalAlpha = Math.min(0.65, (distNorm - 0.52) * 1.28);
        ctx.fillRect(0, y2, width, y1 - y2);
        ctx.globalAlpha = 1;
      }

      maxY = y2;
    }

    for (let n = visibleEnd - 1; n > visibleStart; n--) {
      const seg = segments[n];
      if (seg.p1.camera.z <= 80) continue;

      const segStartZ = seg.index * VISUAL_SEG_LEN;
      const segEndZ = (seg.index + 1) * VISUAL_SEG_LEN;

      let hasOppInSeg = false;
      for (let oi = 0; oi < this.opponents.length; oi++) {
        const oz = this.opponents[oi].z;
        if (oz >= segStartZ && oz < segEndZ) {
          hasOppInSeg = true;
          break;
        }
      }

      if (seg.props.length === 0 && !hasOppInSeg) continue;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, seg.clip);
      ctx.clip();

      for (let pi = 0; pi < seg.props.length; pi++) {
        drawRoadProp(
          ctx,
          seg.props[pi],
          seg.p1.screen.x,
          seg.p1.screen.y,
          seg.p1.screen.w,
          seg.p1.screen.scale,
          track.biome
        );
      }

      if (hasOppInSeg) {
        for (let oi = 0; oi < this.opponents.length; oi++) {
          const opp = this.opponents[oi];
          if (opp.z >= segStartZ && opp.z < segEndZ) {
            const interp = (opp.z - segStartZ) / VISUAL_SEG_LEN;
            const camZ = seg.p1.camera.z + (seg.p2.camera.z - seg.p1.camera.z) * interp;
            if (camZ < 240) continue;

            const sx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * interp;
            const sy = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * interp;
            const sw = seg.p1.screen.w + (seg.p2.screen.w - seg.p1.screen.w) * interp;
            const oppScreenX = sx + opp.x * sw;
            const spriteW = Math.min(width * 0.28, Math.max(6, sw * 0.44));
            const oppTilt = Math.max(-1, Math.min(1, (opp.targetX - opp.x) * 2.5));

            if (spriteW > 24 && (level.weather === 'night' || level.weather === 'rain')) {
              drawHeadlightBeams(ctx, oppScreenX, sy, spriteW * 0.85, level.weather);
            }

            drawRaceCarSprite(ctx, {
              x: oppScreenX,
              y: sy,
              width: spriteW,
              bodyShape: opp.car.bodyShape,
              primaryColor: opp.color,
              secondaryColor: opp.car.secondaryColor,
              accentColor: opp.accentColor,
              spoilerSize: opp.car.spoilerSize,
              steerTilt: oppTilt,
              braking: Math.abs(seg.curve) > 3.1,
              boosting: false,
              bounceY: Math.sin(opp.z * 0.05) * (spriteW * 0.015),
              label: opp.name,
              tier: opp.car.tier,
            });
          }
        }
      }

      ctx.restore();
    }

    const speedRatioVisual = this.playerSpeedZ / this.maxVisualSpeedZ;
    if (speedRatioVisual > 0.72 || isBoostingNow) {
      const lineCount = isBoostingNow ? 22 : 9;
      ctx.strokeStyle = isBoostingNow ? 'rgba(56, 189, 248, 0.4)' : 'rgba(248, 250, 252, 0.16)';
      ctx.lineWidth = isBoostingNow ? 2.2 : 1.2;
      for (let i = 0; i < lineCount; i++) {
        const angle = (i / lineCount) * Math.PI * 2 + nowMs * 0.004;
        const r1 = Math.min(width, height) * 0.36;
        const r2 = Math.min(width, height) * 0.68;
        ctx.beginPath();
        ctx.moveTo(width / 2 + Math.cos(angle) * r1, height * 0.48 + Math.sin(angle) * r1 * 0.6);
        ctx.lineTo(width / 2 + Math.cos(angle) * r2, height * 0.48 + Math.sin(angle) * r2 * 0.6);
        ctx.stroke();
      }
    }

    const pSeg = segments[playerSegIdx];
    const pScreenX = pSeg.p1.screen.x + (pSeg.p2.screen.x - pSeg.p1.screen.x) * playerPercent;
    const pScreenY = pSeg.p1.screen.y + (pSeg.p2.screen.y - pSeg.p1.screen.y) * playerPercent;
    const pScreenW = pSeg.p1.screen.w + (pSeg.p2.screen.w - pSeg.p1.screen.w) * playerPercent;

    const playerCarX = pScreenX + this.playerX * pScreenW;
    const playerCarY = Math.min(height * 0.955, Math.max(height * 0.84, pScreenY));
    const playerSpriteW = Math.min(width * 0.25, Math.max(115, pScreenW * 0.44));
    const bounce =
      speedRatioVisual > 0.05
        ? Math.sin(this.playerZ * 0.08) * (Math.abs(this.playerX) > 1.02 ? 3.2 : 1.1)
        : 0;

    drawHeadlightBeams(ctx, playerCarX, playerCarY, playerSpriteW, level.weather);

    drawRaceCarSprite(ctx, {
      x: playerCarX,
      y: playerCarY,
      width: playerSpriteW,
      bodyShape: car.bodyShape,
      primaryColor: car.primaryColor,
      secondaryColor: car.secondaryColor,
      accentColor: car.accentColor,
      spoilerSize: car.spoilerSize,
      steerTilt: this.steerVisual,
      braking,
      boosting: isBoostingNow,
      bounceY: bounce,
    });

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawCinematicAtmosphere(
      ctx,
      width,
      height,
      horizonY,
      level.weather,
      speedRatioVisual,
      this.skyOffset,
      this.isMobile
    );
    drawWeatherOverlay(ctx, width, height, level.weather, nowMs / 1000, this.isMobile);

    this.frameTex.refresh();
  }
}
