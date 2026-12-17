import Phaser from 'phaser';
import { GAME_CONFIG } from '../config';
import { Boss } from '../entities/Boss';
import { Enemy } from '../entities/Enemy';
import { CombatSystem } from './CombatSystem';

export class TowerSystem {
  public x: number;
  public y: number;
  public active: boolean = false;
  public level: number = 0;
  public fireIntervalMs: number = GAME_CONFIG.tower.fireIntervalMs;
  public arrowDamage: number = GAME_CONFIG.tower.arrowDamage;

  private sprite: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private rangeCircle: Phaser.GameObjects.Arc;
  private cooldownTimerMs: number = 0;
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.x = x;
    this.y = y;

    this.shadow = scene.add.image(x, y + 84, 'shadow');
    this.shadow.setScale(1.35, 0.9);
    this.shadow.setAlpha(0.75);
    this.shadow.setDepth(y - 1);

    this.rangeCircle = scene.add.circle(x, y + 24, GAME_CONFIG.tower.range);
    this.rangeCircle.setStrokeStyle(2, 0x8be0ff, 0.25);
    this.rangeCircle.setFillStyle(0x52b8ff, 0.04);
    this.rangeCircle.setDepth(1);
    this.rangeCircle.setVisible(false);

    this.sprite = scene.add.image(x, y, 'black_archery');
    this.sprite.setScale(1);
    this.sprite.clearTint();
    this.sprite.setAlpha(1);
    this.sprite.setDepth(y + 88);
  }

  public refreshTextures(): void {
    if (this.scene.textures.exists('black_archery')) {
      this.sprite.setTexture('black_archery');
    }
    if (this.scene.textures.exists('shadow')) {
      this.shadow.setTexture('shadow');
    }
  }

  public reset(): void {
    this.active = false;
    this.level = 0;
    this.fireIntervalMs = GAME_CONFIG.tower.fireIntervalMs;
    this.arrowDamage = GAME_CONFIG.tower.arrowDamage;
    this.cooldownTimerMs = 0;
    this.sprite.setScale(1);
    this.sprite.clearTint();
    this.sprite.setAlpha(1);
    this.rangeCircle.setVisible(false);
  }

  public activate(): void {
    this.active = true;
    this.level = 1;
    this.sprite.clearTint();
    this.sprite.setAlpha(1);
    this.rangeCircle.setVisible(true);
    this.scene.tweens.add({
      targets: this.sprite,
      scaleX: 1.06,
      scaleY: 0.94,
      duration: 140,
      yoyo: true,
    });
  }

  public upgrade(): void {
    if (!this.active) {
      this.activate();
      return;
    }
    this.level += 1;
    this.fireIntervalMs = Math.max(480, Math.round(this.fireIntervalMs * 0.8));
    this.arrowDamage += 1;
    this.scene.tweens.add({
      targets: this.sprite,
      scaleX: 1.05,
      scaleY: 0.94,
      duration: 120,
      yoyo: true,
    });
  }

  public update(
    dtSec: number,
    enemies: Enemy[],
    boss: Boss | null,
    combat: CombatSystem
  ): void {
    if (!this.active) return;

    this.cooldownTimerMs = Math.max(0, this.cooldownTimerMs - dtSec * 1000);
    if (this.cooldownTimerMs > 0) return;

    let bestTarget: { x: number; y: number } | null = null;
    let bestDist: number = GAME_CONFIG.tower.range;

    for (const e of enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (d <= bestDist) {
        bestDist = d;
        bestTarget = { x: e.x, y: e.y };
      }
    }

    if (!bestTarget && boss && !boss.dead) {
      const d = Math.hypot(boss.x - this.x, boss.y - this.y);
      if (d <= GAME_CONFIG.tower.range + 30) {
        bestTarget = { x: boss.x, y: boss.y };
      }
    }

    if (bestTarget) {
      const originY = this.y - 36;
      const angle = Math.atan2(bestTarget.y - originY, bestTarget.x - this.x);
      combat.spawnArrow(
        this.x,
        originY,
        angle,
        GAME_CONFIG.tower.arrowSpeed,
        this.arrowDamage,
        true
      );
      this.cooldownTimerMs = this.fireIntervalMs;
    }
  }
}
