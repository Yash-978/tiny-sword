import Phaser from 'phaser';
import { EnemyAIState, EnemyType, GAME_CONFIG } from '../config';

export class Enemy {
  public id: number;
  public type: EnemyType;
  public sprite: Phaser.GameObjects.Sprite;
  public shadow: Phaser.GameObjects.Image;
  public telegraphGfx: Phaser.GameObjects.Graphics;
  private hpBarBg: Phaser.GameObjects.Rectangle;
  private hpBarFill: Phaser.GameObjects.Rectangle;

  public x: number;
  public y: number;
  public baseScale: number;
  public radius: number;
  public hp: number;
  public maxHp: number;
  public speed: number;
  public damage: number;
  public knockbackResist: number;

  public state: EnemyAIState = 'IDLE';
  public stateTimerMs: number = 0;
  public aimAngle: number = 0;
  public chargeDirX: number = 0;
  public chargeDirY: number = 0;
  public hasDealtHitThisAttack: boolean = false;

  // Independent patrol state
  public patrolTargetX: number;
  public patrolTargetY: number;
  public patrolWaitMs: number = 0;

  public knockbackVx: number = 0;
  public knockbackVy: number = 0;
  public hurtFlashMs: number = 0;
  public dead: boolean = false;

  private scene: Phaser.Scene;

  constructor(
    scene: Phaser.Scene,
    id: number,
    type: EnemyType,
    x: number,
    y: number,
    hpMultiplier = 1
  ) {
    this.scene = scene;
    this.id = id;
    this.type = type;
    this.x = x;
    this.y = y;
    this.patrolTargetX = x;
    this.patrolTargetY = y;

    const cfg = GAME_CONFIG.enemies[type];
    this.radius = cfg.radius;
    this.maxHp = Math.ceil(cfg.hp * hpMultiplier);
    this.hp = this.maxHp;
    this.speed = cfg.speed;
    this.damage = cfg.damage;
    this.knockbackResist = cfg.knockbackResist;

    this.baseScale = type === 'goblin' ? 0.44 : 1.0;

    this.shadow = scene.add.image(x, y + 20, 'shadow');
    this.shadow.setScale(0.46);
    this.shadow.setAlpha(0.7);
    this.telegraphGfx = scene.add.graphics();

    const initialTex =
      type === 'goblin'
        ? 'goblin'
        : type === 'archer'
          ? 'blue_archer_idle'
          : 'blue_lancer_idle';
    const initialAnim = `${type}_idle`;

    this.sprite = scene.add.sprite(x, y, initialTex, 0);
    this.sprite.setScale(this.baseScale);
    if (scene.anims.exists(initialAnim)) {
      this.sprite.play(initialAnim);
    }

    this.hpBarBg = scene.add.rectangle(x, y - 34, 34, 5, 0x1a151c, 0.85);
    this.hpBarFill = scene.add.rectangle(x, y - 34, 32, 3, 0xe54848, 1);
    this.hpBarBg.setVisible(false);
    this.hpBarFill.setVisible(false);

    this.syncVisuals();
  }

  public setFlipX(flip: boolean): void {
    this.sprite.setFlipX(flip);
  }

  public playAnim(animKey: string, ignoreIfPlaying = true): void {
    if (!this.scene.anims.exists(animKey)) return;
    if (ignoreIfPlaying && this.sprite.anims.currentAnim?.key === animKey) return;
    this.sprite.play(animKey, ignoreIfPlaying);
  }

  public clearTelegraph(): void {
    this.telegraphGfx.clear();
  }

  public drawTelegraph(kind: 'goblin' | 'archer' | 'lancer', angle: number, dirX: number, dirY: number): void {
    this.telegraphGfx.clear();
    if (kind === 'goblin') {
      this.telegraphGfx.lineStyle(2.5, 0xff5a4f, 0.85);
      this.telegraphGfx.strokeCircle(this.x, this.y + 8, 28);
    } else if (kind === 'archer') {
      this.telegraphGfx.lineStyle(2, 0xffb347, 0.65);
      this.telegraphGfx.beginPath();
      this.telegraphGfx.moveTo(this.x, this.y);
      this.telegraphGfx.lineTo(this.x + Math.cos(angle) * 210, this.y + Math.sin(angle) * 210);
      this.telegraphGfx.strokePath();
    } else {
      this.telegraphGfx.lineStyle(16, 0xff4545, 0.25);
      this.telegraphGfx.beginPath();
      this.telegraphGfx.moveTo(this.x, this.y + 6);
      this.telegraphGfx.lineTo(this.x + dirX * 195, this.y + 6 + dirY * 195);
      this.telegraphGfx.strokePath();
    }
  }

  public recoverVisuals(dtSec: number, dtMs: number): void {
    if (this.hurtFlashMs > 0) {
      this.hurtFlashMs = Math.max(0, this.hurtFlashMs - dtMs);
      if (this.hurtFlashMs <= 0) {
        this.sprite.clearTint();
      }
    }
    this.sprite.scaleX += (this.baseScale - this.sprite.scaleX) * Math.min(1, dtSec * 14);
    this.sprite.scaleY += (this.baseScale - this.sprite.scaleY) * Math.min(1, dtSec * 14);
  }

  public takeDamage(
    amount: number,
    fromX: number,
    fromY: number,
    knockbackForce: number
  ): boolean {
    if (this.dead) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlashMs = 130;
    this.sprite.setTint(0xff8080);
    this.sprite.setScale(this.baseScale * 1.12, this.baseScale * 0.88);

    const dx = this.x - fromX;
    const dy = this.y - fromY;
    const dist = Math.hypot(dx, dy) || 1;
    const impulse = knockbackForce / this.knockbackResist;
    this.knockbackVx = (dx / dist) * impulse;
    this.knockbackVy = (dy / dist) * impulse;

    if (this.hp < this.maxHp && this.hp > 0) {
      this.hpBarBg.setVisible(true);
      this.hpBarFill.setVisible(true);
      const ratio = Math.max(0, this.hp / this.maxHp);
      this.hpBarFill.width = Math.max(2, 32 * ratio);
    }

    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.dead = true;
      this.telegraphGfx.clear();
      this.hpBarBg.setVisible(false);
      this.hpBarFill.setVisible(false);
      if (this.type === 'goblin' && this.scene.anims.exists('goblin_hurt')) {
        this.sprite.play('goblin_hurt');
      }
      return true;
    }
    return false;
  }

  public syncVisuals(): void {
    const rx = Math.round(this.x);
    const ry = Math.round(this.y);
    this.sprite.setPosition(rx, ry);
    this.sprite.setDepth(this.y);
    this.shadow.setPosition(rx, ry + 20);
    this.shadow.setDepth(this.y - 1);
    this.telegraphGfx.setDepth(this.y - 2);
    this.hpBarBg.setPosition(rx, ry - 36).setDepth(this.y + 50);
    this.hpBarFill
      .setPosition(rx - (32 - this.hpBarFill.width) / 2, ry - 36)
      .setDepth(this.y + 51);
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.telegraphGfx.destroy();
    this.hpBarBg.destroy();
    this.hpBarFill.destroy();
  }
}
