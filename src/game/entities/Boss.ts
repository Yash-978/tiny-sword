import Phaser from 'phaser';
import { GAME_CONFIG } from '../config';
import {
  BoxObstacle,
  CircleObstacle,
  HorizontalCapsuleObstacle,
  IslandPlayBounds,
  resolveWorldCollision,
} from '../world/WorldCollision';

export type BossAttackPattern = 'SLAM' | 'CHARGE';
export type BossState = 'CHASE' | 'WINDUP' | 'EXECUTING' | 'RECOVERY' | 'DEAD';

export class Boss {
  public sprite: Phaser.GameObjects.Sprite;
  public shadow: Phaser.GameObjects.Image;
  public telegraphGfx: Phaser.GameObjects.Graphics;

  public name: string = GAME_CONFIG.boss.name;
  public x: number;
  public y: number;
  public baseScale: number = 1.32;
  public radius: number = GAME_CONFIG.boss.radius;
  public hp: number;
  public maxHp: number;
  public phase: 1 | 2 = 1;
  public state: BossState = 'CHASE';
  public pattern: BossAttackPattern = 'SLAM';
  public dead: boolean = false;

  private stateTimerMs: number = 0;
  private attackCooldownMs: number = 1100;
  private chargeDirX: number = 0;
  private chargeDirY: number = 0;
  private hasHitThisAttack: boolean = false;
  private hurtFlashMs: number = 0;
  private knockbackVx: number = 0;
  private knockbackVy: number = 0;
  private patternToggle: number = 0;

  private scene: Phaser.Scene;
  private onSlamImpact?: (x: number, y: number, radius: number) => void;
  private onPhaseTwo?: () => void;
  private onVictoryComplete?: () => void;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    hpMultiplier = 1,
    callbacks?: {
      onSlamImpact?: (x: number, y: number, radius: number) => void;
      onPhaseTwo?: () => void;
      onVictoryComplete?: () => void;
    }
  ) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.maxHp = Math.ceil(GAME_CONFIG.boss.maxHp * hpMultiplier);
    this.hp = this.maxHp;
    this.onSlamImpact = callbacks?.onSlamImpact;
    this.onPhaseTwo = callbacks?.onPhaseTwo;
    this.onVictoryComplete = callbacks?.onVictoryComplete;

    this.shadow = scene.add.image(x, y + 28, 'shadow');
    this.shadow.setScale(0.75);
    this.shadow.setAlpha(0.78);
    this.telegraphGfx = scene.add.graphics();

    this.sprite = scene.add.sprite(x, y, 'black_warrior_idle', 0);
    this.sprite.setScale(this.baseScale);
    if (scene.anims.exists('boss_idle')) {
      this.sprite.play('boss_idle');
    }
    this.syncVisuals();
  }

  private playAnim(key: string, ignoreIfPlaying = true): void {
    if (!this.scene.anims.exists(key)) return;
    if (ignoreIfPlaying && this.sprite.anims.currentAnim?.key === key) return;
    this.sprite.play(key, ignoreIfPlaying);
  }

  public takeDamage(amount: number, fromX: number, fromY: number): boolean {
    if (this.dead) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlashMs = 115;
    this.sprite.setTint(0xff7d7d);
    this.sprite.setScale(this.baseScale * 1.07, this.baseScale * 0.93);

    const dx = this.x - fromX;
    const dy = this.y - fromY;
    const dist = Math.hypot(dx, dy) || 1;
    this.knockbackVx = (dx / dist) * 70;
    this.knockbackVy = (dy / dist) * 70;

    if (this.phase === 1 && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      this.onPhaseTwo?.();
    }

    if (this.hp <= 0) {
      this.dead = true;
      this.state = 'DEAD';
      this.telegraphGfx.clear();
      this.playDeathAnimation();
      return true;
    }
    return false;
  }

  private playDeathAnimation(): void {
    this.playAnim('boss_guard', false);
    this.scene.tweens.add({
      targets: this.sprite,
      scaleX: this.baseScale * 1.25,
      scaleY: this.baseScale * 0.72,
      alpha: 0,
      duration: 900,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.onVictoryComplete?.();
      },
    });
    this.scene.tweens.add({
      targets: this.shadow,
      alpha: 0,
      duration: 850,
    });
  }

  public update(
    dtSec: number,
    playerX: number,
    playerY: number,
    obstacles: CircleObstacle[],
    bounds: IslandPlayBounds,
    capsules: HorizontalCapsuleObstacle[] = [],
    boxes: BoxObstacle[] = []
  ): { contactAttackActive: boolean } {
    if (this.dead) return { contactAttackActive: false };

    const dtMs = dtSec * 1000;
    let contactAttackActive = false;

    if (this.hurtFlashMs > 0) {
      this.hurtFlashMs = Math.max(0, this.hurtFlashMs - dtMs);
      if (this.hurtFlashMs <= 0) {
        if (this.phase === 2) {
          this.sprite.setTint(0xffb2b2);
        } else {
          this.sprite.clearTint();
        }
      }
    }

    this.sprite.scaleX += (this.baseScale - this.sprite.scaleX) * Math.min(1, dtSec * 12);
    this.sprite.scaleY += (this.baseScale - this.sprite.scaleY) * Math.min(1, dtSec * 12);

    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed =
      this.phase === 2 ? GAME_CONFIG.boss.phase2Speed : GAME_CONFIG.boss.speed;

    let vx = 0;
    let vy = 0;

    if (this.state === 'CHASE') {
      this.telegraphGfx.clear();
      this.attackCooldownMs = Math.max(0, this.attackCooldownMs - dtMs);
      if (Math.abs(dx) > 4) this.sprite.setFlipX(dx < 0);

      vx = (dx / dist) * speed;
      vy = (dy / dist) * speed;
      this.playAnim('boss_run', true);

      if (this.attackCooldownMs <= 0 && dist < 320) {
        this.patternToggle++;
        if (dist <= GAME_CONFIG.boss.slamRadius + 24 && this.patternToggle % 2 === 1) {
          this.pattern = 'SLAM';
          this.state = 'WINDUP';
          this.stateTimerMs =
            this.phase === 2
              ? GAME_CONFIG.boss.slamPrepPhase2Ms
              : GAME_CONFIG.boss.slamPrepMs;
          this.playAnim('boss_guard', false);
        } else {
          this.pattern = 'CHARGE';
          this.state = 'WINDUP';
          this.stateTimerMs =
            this.phase === 2
              ? GAME_CONFIG.boss.chargePrepPhase2Ms
              : GAME_CONFIG.boss.chargePrepMs;
          this.chargeDirX = dx / dist;
          this.chargeDirY = dy / dist;
          this.playAnim('boss_guard', false);
        }
        this.hasHitThisAttack = false;
      }
    } else if (this.state === 'WINDUP') {
      this.stateTimerMs -= dtMs;
      this.drawTelegraph();

      if (this.pattern === 'CHARGE' && this.stateTimerMs > 250) {
        this.chargeDirX = dx / dist;
        this.chargeDirY = dy / dist;
        if (Math.abs(dx) > 4) this.sprite.setFlipX(dx < 0);
      }

      if (this.stateTimerMs <= 0) {
        this.telegraphGfx.clear();
        this.state = 'EXECUTING';
        if (this.pattern === 'SLAM') {
          this.stateTimerMs = 260;
          this.playAnim('boss_attack2', false);
          this.onSlamImpact?.(this.x, this.y, GAME_CONFIG.boss.slamRadius);
          this.sprite.setScale(this.baseScale * 1.2, this.baseScale * 0.84);
        } else {
          this.stateTimerMs = GAME_CONFIG.boss.chargeDurationMs;
          this.playAnim('boss_attack1', false);
          this.sprite.setScale(this.baseScale * 1.15, this.baseScale * 0.9);
        }
      }
    } else if (this.state === 'EXECUTING') {
      this.stateTimerMs -= dtMs;
      if (this.pattern === 'CHARGE') {
        vx = this.chargeDirX * GAME_CONFIG.boss.chargeSpeed;
        vy = this.chargeDirY * GAME_CONFIG.boss.chargeSpeed;
        contactAttackActive = !this.hasHitThisAttack;
      }
      if (this.stateTimerMs <= 0) {
        this.state = 'RECOVERY';
        this.stateTimerMs =
          this.phase === 2
            ? GAME_CONFIG.boss.recoveryPhase2Ms
            : GAME_CONFIG.boss.recoveryMs;
        this.playAnim('boss_idle', true);
      }
    } else if (this.state === 'RECOVERY') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.state = 'CHASE';
        this.attackCooldownMs = this.phase === 2 ? 520 : 880;
      }
    }

    vx += this.knockbackVx;
    vy += this.knockbackVy;
    this.knockbackVx *= Math.pow(0.002, dtSec);
    this.knockbackVy *= Math.pow(0.002, dtSec);

    const stepX = vx * dtSec;
    const stepY = vy * dtSec;
    const substeps = Math.max(1, Math.ceil(Math.hypot(stepX, stepY) / 12));
    let curX = this.x;
    let curY = this.y;
    for (let s = 0; s < substeps; s++) {
      const resolved = resolveWorldCollision(
        curX + stepX / substeps,
        curY + stepY / substeps,
        this.radius,
        obstacles,
        bounds,
        capsules,
        boxes
      );
      curX = resolved.x;
      curY = resolved.y;
    }
    this.x = curX;
    this.y = curY;

    this.syncVisuals();
    return { contactAttackActive };
  }

  public markAttackHit(): void {
    this.hasHitThisAttack = true;
  }

  private drawTelegraph(): void {
    this.telegraphGfx.clear();
    if (this.pattern === 'SLAM') {
      const r = GAME_CONFIG.boss.slamRadius;
      this.telegraphGfx.lineStyle(3, 0xff3b3b, 0.9);
      this.telegraphGfx.fillStyle(0xff3b3b, 0.2);
      this.telegraphGfx.fillCircle(this.x, this.y + 12, r);
      this.telegraphGfx.strokeCircle(this.x, this.y + 12, r);
    } else {
      const len = 250;
      const endX = this.x + this.chargeDirX * len;
      const endY = this.y + this.chargeDirY * len;
      this.telegraphGfx.lineStyle(34, 0xff4747, 0.22);
      this.telegraphGfx.beginPath();
      this.telegraphGfx.moveTo(this.x, this.y + 8);
      this.telegraphGfx.lineTo(endX, endY + 8);
      this.telegraphGfx.strokePath();

      this.telegraphGfx.lineStyle(3, 0xff7878, 0.85);
      this.telegraphGfx.beginPath();
      this.telegraphGfx.moveTo(this.x, this.y + 8);
      this.telegraphGfx.lineTo(endX, endY + 8);
      this.telegraphGfx.strokePath();
    }
  }

  private syncVisuals(): void {
    const rx = Math.round(this.x);
    const ry = Math.round(this.y);
    this.sprite.setPosition(rx, ry);
    this.sprite.setDepth(this.y);
    this.shadow.setPosition(rx, ry + 28);
    this.shadow.setDepth(this.y - 1);
    this.telegraphGfx.setDepth(this.y - 2);
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.telegraphGfx.destroy();
  }
}
