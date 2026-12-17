import Phaser from 'phaser';
import { ResolvedAssetStatus } from '../assets/AssetCatalog';
import { AssetStorage } from '../assets/AssetStorage';

/**
 * Loads original Pixel Frog Tiny Swords PNG assets and sprite sheets
 * from IndexedDB (user-imported), public/art, or bundled project assets.
 * Preserves exact original pixels, transparency, and nearest-neighbor rendering.
 */
export class AssetManager {
  private scene: Phaser.Scene;
  public lastStatuses: ResolvedAssetStatus[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private loadHtmlImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = url;
    });
  }

  public async loadAllAssets(): Promise<ResolvedAssetStatus[]> {
    const statuses = await AssetStorage.resolveAllAssets();
    this.lastStatuses = statuses;

    await Promise.all(
      statuses.map(async (entry) => {
        if (!entry.url) return;
        try {
          const img = await this.loadHtmlImage(entry.url);
          const { key, type, frameWidth, frameHeight } = entry.spec;

          if (this.scene.textures.exists(key)) {
            this.scene.textures.remove(key);
          }

          if (type === 'spritesheet' && frameWidth && frameHeight) {
            const tex = this.scene.textures.addSpriteSheet(key, img, {
              frameWidth,
              frameHeight,
            });
            tex?.setFilter(Phaser.Textures.FilterMode.NEAREST);
          } else {
            const tex = this.scene.textures.addImage(key, img);
            tex?.setFilter(Phaser.Textures.FilterMode.NEAREST);
          }
        } catch {
          // Leave as missing if load failed
        }
      })
    );

    this.ensureParticlePixel();
    this.registerAnimations();
    return statuses;
  }

  private ensureParticlePixel(): void {
    if (this.scene.textures.exists('particle_px')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 4, 4);
    }
    const tex = this.scene.textures.addCanvas('particle_px', canvas);
    tex?.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }

  private registerAnimations(): void {
    const anims = this.scene.anims;

    const recreate = (
      animKey: string,
      texKey: string,
      start: number,
      end: number,
      frameRate: number,
      repeat: number
    ) => {
      if (!this.scene.textures.exists(texKey)) return;
      if (anims.exists(animKey)) {
        anims.remove(animKey);
      }
      const tex = this.scene.textures.get(texKey);
      const maxFrame = Math.max(0, tex.frameTotal - 2); // exclude __BASE
      const clampedEnd = Math.min(end, maxFrame);
      if (clampedEnd < start) return;

      anims.create({
        key: animKey,
        frames: anims.generateFrameNumbers(texKey, { start, end: clampedEnd }),
        frameRate,
        repeat,
      });
    };

    // Red Warrior (Player)
    recreate('warrior_idle', 'warrior_idle', 0, 7, 10, -1);
    recreate('warrior_run', 'warrior_run', 0, 5, 12, -1);
    recreate('warrior_attack', 'warrior_attack1', 0, 3, 18, 0);

    // Goblin (goblline.png 6x4 @ 256x256)
    recreate('goblin_idle', 'goblin', 0, 5, 9, -1);
    recreate('goblin_run', 'goblin', 6, 11, 11, -1);
    recreate('goblin_attack', 'goblin', 12, 17, 14, 0);
    recreate('goblin_hurt', 'goblin', 18, 23, 12, 0);

    // Blue Archer
    recreate('archer_idle', 'blue_archer_idle', 0, 5, 9, -1);
    recreate('archer_run', 'blue_archer_run', 0, 3, 10, -1);
    recreate('archer_shoot', 'blue_archer_shoot', 0, 7, 14, 0);

    // Blue Lancer (5 directional attack sheets!)
    recreate('lancer_idle', 'blue_lancer_idle', 0, 11, 10, -1);
    recreate('lancer_run', 'blue_lancer_run', 0, 5, 12, -1);
    recreate('lancer_attack_right', 'blue_lancer_right_attack', 0, 2, 12, 0);
    recreate('lancer_attack_up', 'blue_lancer_up_attack', 0, 2, 12, 0);
    recreate('lancer_attack_down', 'blue_lancer_down_attack', 0, 2, 12, 0);
    recreate('lancer_attack_upright', 'blue_lancer_upright_attack', 0, 2, 12, 0);
    recreate('lancer_attack_downright', 'blue_lancer_downright_attack', 0, 2, 12, 0);

    // Black Warrior (Boss)
    recreate('boss_idle', 'black_warrior_idle', 0, 7, 10, -1);
    recreate('boss_run', 'black_warrior_run', 0, 5, 12, -1);
    recreate('boss_attack1', 'black_warrior_attack1', 0, 3, 15, 0);
    recreate('boss_attack2', 'black_warrior_attack2', 0, 3, 14, 0);
    recreate('boss_guard', 'black_warrior_guard', 0, 5, 12, 0);

    // Environment Props & Water
    recreate('tree_sway', 'tree1', 0, 7, 7, -1);
    recreate('bush_sway', 'bush1', 0, 7, 6, -1);
    recreate('water_foam_loop', 'water_foam', 0, 15, 9, -1);
    recreate('water_rocks_loop', 'water_rocks', 0, 15, 8, -1);
  }
}
