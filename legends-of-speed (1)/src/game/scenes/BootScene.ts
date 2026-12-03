import Phaser from 'phaser';
import { RaceSessionConfig } from '../RaceEventBus';

export class BootScene extends Phaser.Scene {
  private sessionConfig: RaceSessionConfig;
  private eventBus: Phaser.Events.EventEmitter;

  constructor(sessionConfig: RaceSessionConfig, eventBus: Phaser.Events.EventEmitter) {
    super({ key: 'BootScene' });
    this.sessionConfig = sessionConfig;
    this.eventBus = eventBus;
  }

  public create(): void {
    // Generate reusable asphalt micro-speckle texture via Phaser TextureManager
    if (!this.textures.exists('asphalt-grain')) {
      const tex = this.textures.createCanvas('asphalt-grain', 128, 128);
      if (tex) {
        const ctx = tex.getContext();
        ctx.clearRect(0, 0, 128, 128);
        for (let i = 0; i < 900; i++) {
          const x = (i * 73 + 17) % 128;
          const y = (i * 137 + 41) % 128;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.032)' : 'rgba(0, 0, 0, 0.075)';
          ctx.fillRect(x, y, i % 4 === 0 ? 2 : 1, 1);
        }
        tex.refresh();
      }
    }

    this.scene.start('RaceScene', {
      sessionConfig: this.sessionConfig,
      eventBus: this.eventBus,
    });
  }
}
