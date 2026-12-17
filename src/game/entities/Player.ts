import Phaser from 'phaser';
import { GAME_CONFIG } from '../config';
import {
  BoxObstacle,
  CircleObstacle,
  HorizontalCapsuleObstacle,
  IslandPlayBounds,
  resolveWorldCollision,
} from '../world/WorldCollision';

export class Player {
  public sprite: Phaser.GameObjects.Sprite;
  public shadow: Phaser.GameObjects.Image;

  public x: number;
  public y: number;
  public radius: number = GAME_CONFIG.player.radius;

  public hp: number = GAME_CONFIG.player.maxHp;
  public maxHp: number = GAME_CONFIG.player.maxHp;
  public moveSpeed: number = GAME_CONFIG.player.speed;

  public swordDamage: number = GAME_CONFIG.player.swordDamage;
  public swordRange: number = GAME_CONFIG.player.swordRange;
  public attackCooldownMs: number = GAME_CONFIG.player.attackCooldownMs;
  public dashCooldownMs: number = GAME_CONFIG.player.dashCooldownMs;

  public facingAngle: number = 0;
  public facingX: number = 1;
  public facingY: number = 0;

  private attackTimerMs: number = 0;
  private attackActiveRemainingMs: number = 0;
  private dashCooldownRemainingMs: number = 0;
  private dashActiveRemainingMs: number = 0;
  private dashDirX: number = 1;
  private dashDirY: number = 0;

  private invulnRemainingMs: number = 0;
  private hurtAnimRemainingMs: number = 0;
  private knockbackVx: number = 0;
  private knockbackVy: number = 0;
  private dashTrailAccum: number = 0;

  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.x = x;
    this.y = y;

    this.shadow = scene.add.image(x, y + 22, 'shadow');
    this.shadow.setScale(0.5);
    this.shadow.setAlpha(0.75);
    this.shadow.setDepth(y - 1);

    this.sprite = scene.add.sprite(x, y, 'warrior_idle', 0);
    if (scene.anims.exists('warrior_idle')) {
      this.sprite.play('warrior_idle');
    }
    this.sprite.setDepth(y);
  }

  public refreshTextures(): void {
    if (this.scene.textures.exists('shadow')) {
      this.shadow.setTexture('shadow');
    }
    if (this.scene.textures.exists('warrior_idle')) {
      this.sprite.setTexture('warrior_idle', 0);
    }
    if (this.scene.anims.exists('warrior_idle')) {
      this.sprite.play('warrior_idle', true);
    }
  }

  public reset(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.maxHp = GAME_CONFIG.player.maxHp;
    this.hp = this.maxHp;
    this.moveSpeed = GAME_CONFIG.player.speed;
    this.swordDamage = GAME_CONFIG.player.swordDamage;
    this.swordRange = GAME_CONFIG.player.swordRange;
    this.attackCooldownMs = GAME_CONFIG.player.attackCooldownMs;
    this.dashCooldownMs = GAME_CONFIG.player.dashCooldownMs;

    this.facingAngle = 0;
    this.facingX = 1;
    this.facingY = 0;
    this.attackTimerMs = 0;
    this.attackActiveRemainingMs = 0;
    this.dashCooldownRemainingMs = 0;
    this.dashActiveRemainingMs = 0;
    this.invulnRemainingMs = 0;
    this.hurtAnimRemainingMs = 0;
    this.knockbackVx = 0;
    this.knockbackVy = 0;

    this.sprite.clearTint();
    this.sprite.setAlpha(1);
    this.sprite.setScale(1, 1);
    if (this.scene.anims.exists('warrior_idle')) {
      this.sprite.play('warrior_idle');
    }
    this.syncVisuals();
  }

  /**
   * Revives the player in Endless mode at spawn with full upgraded HP and 3s immunity.
   */
  public reviveAt(x: number, y: number, immunityMs = GAME_CONFIG.player.reviveInvulnMs): void {
    this.x = x;
    this.y = y;
    this.hp = this.maxHp;
    this.invulnRemainingMs = immunityMs;
    this.hurtAnimRemainingMs = 0;
    this.dashActiveRemainingMs = 0;
    this.knockbackVx = 0;
    this.knockbackVy = 0;
    this.sprite.clearTint();
    this.sprite.setAlpha(1);
    this.sprite.setScale(1, 1);
    if (this.scene.anims.exists('warrior_idle')) {
      this.sprite.play('warrior_idle', true);
    }
    this.syncVisuals();
  }

  public isInvulnerable(): boolean {
    return this.invulnRemainingMs > 0 || this.dashActiveRemainingMs > 0;
  }

  public getInvulnRemainingMs(): number {
    return this.invulnRemainingMs;
  }

  public isDashing(): boolean {
    return this.dashActiveRemainingMs > 0;
  }

  public canAttack(): boolean {
    return this.attackTimerMs <= 0 && this.dashActiveRemainingMs <= 0;
  }

  public canDash(): boolean {
    return this.dashCooldownRemainingMs <= 0 && this.dashActiveRemainingMs <= 0;
  }

  public getAttackCooldownRatio(): number {
    return Math.max(0, Math.min(1, this.attackTimerMs / this.attackCooldownMs));
  }

  public getDashCooldownRatio(): number {
    return Math.max(0, Math.min(1, this.dashCooldownRemainingMs / this.dashCooldownMs));
  }

  public startAttack(aimAngle?: number): number {
    if (typeof aimAngle === 'number') {
      this.facingAngle = aimAngle;
      this.facingX = Math.cos(aimAngle);
      this.facingY = Math.sin(aimAngle);
      if (Math.abs(this.facingX) > 0.12) {
        this.sprite.setFlipX(this.facingX < 0);
      }
    }
    this.attackTimerMs = this.attackCooldownMs;
    this.attackActiveRemainingMs = GAME_CONFIG.player.attackActiveMs;
    if (this.scene.anims.exists('warrior_attack')) {
      this.sprite.play('warrior_attack', true);
    }
    this.sprite.setScale(1.08, 0.94);
    return this.facingAngle;
  }

  public startDash(moveX: number, moveY: number): boolean {
    if (!this.canDash()) return false;
    const len = Math.hypot(moveX, moveY);
    if (len > 0.05) {
      this.dashDirX = moveX / len;
      this.dashDirY = moveY / len;
    } else {
      this.dashDirX = this.facingX || 1;
      this.dashDirY = this.facingY || 0;
    }
    this.dashActiveRemainingMs = GAME_CONFIG.player.dashDurationMs;
    this.dashCooldownRemainingMs = this.dashCooldownMs;
    this.sprite.setScale(1.12, 0.88);
    this.sprite.setAlpha(0.8);
    return true;
  }

  public takeDamage(amount: number, fromX: number, fromY: number): boolean {
    if (this.isInvulnerable() || this.hp <= 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnRemainingMs = GAME_CONFIG.player.invulnAfterHitMs;
    this.hurtAnimRemainingMs = 200;

    const dx = this.x - fromX;
    const dy = this.y - fromY;
    const dist = Math.hypot(dx, dy) || 1;
    this.knockbackVx = (dx / dist) * GAME_CONFIG.player.knockbackForce;
    this.knockbackVy = (dy / dist) * GAME_CONFIG.player.knockbackForce;

    this.sprite.setTint(0xff6666);
    this.sprite.setScale(0.9, 1.12);
    return true;
  }

  public heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  public update(
    dtSec: number,
    inputX: number,
    inputY: number,
    obstacles: CircleObstacle[],
    bounds: IslandPlayBounds,
    capsules: HorizontalCapsuleObstacle[] = [],
    boxes: BoxObstacle[] = []
  ): void {
    const dtMs = dtSec * 1000;

    if (this.attackTimerMs > 0) this.attackTimerMs = Math.max(0, this.attackTimerMs - dtMs);
    if (this.attackActiveRemainingMs > 0) {
      this.attackActiveRemainingMs = Math.max(0, this.attackActiveRemainingMs - dtMs);
    }
    if (this.dashCooldownRemainingMs > 0) {
      this.dashCooldownRemainingMs = Math.max(0, this.dashCooldownRemainingMs - dtMs);
    }
    if (this.invulnRemainingMs > 0) {
      this.invulnRemainingMs = Math.max(0, this.invulnRemainingMs - dtMs);
    }
    if (this.hurtAnimRemainingMs > 0) {
      this.hurtAnimRemainingMs = Math.max(0, this.hurtAnimRemainingMs - dtMs);
      if (this.hurtAnimRemainingMs <= 0) {
        this.sprite.clearTint();
      }
    }

    this.sprite.scaleX += (1 - this.sprite.scaleX) * Math.min(1, dtSec * 16);
    this.sprite.scaleY += (1 - this.sprite.scaleY) * Math.min(1, dtSec * 16);

    let vx = 0;
    let vy = 0;

    if (this.dashActiveRemainingMs > 0) {
      this.dashActiveRemainingMs = Math.max(0, this.dashActiveRemainingMs - dtMs);
      vx = this.dashDirX * GAME_CONFIG.player.dashSpeed;
      vy = this.dashDirY * GAME_CONFIG.player.dashSpeed;

      this.dashTrailAccum += dtMs;
      if (this.dashTrailAccum >= 38) {
        this.dashTrailAccum = 0;
        this.spawnDashGhost();
      }
      if (this.dashActiveRemainingMs <= 0) {
        this.sprite.setAlpha(1);
      }
    } else {
      const len = Math.hypot(inputX, inputY);
      if (len > 0.05) {
        const nx = inputX / len;
        const ny = inputY / len;
        vx = nx * this.moveSpeed;
        vy = ny * this.moveSpeed;

        if (this.attackActiveRemainingMs <= 0) {
          this.facingX = nx;
          this.facingY = ny;
          this.facingAngle = Math.atan2(ny, nx);
        }
        if (Math.abs(nx) > 0.1) {
          this.sprite.setFlipX(nx < 0);
        }
      }
    }

    vx += this.knockbackVx;
    vy += this.knockbackVy;
    this.knockbackVx *= Math.pow(0.002, dtSec);
    this.knockbackVy *= Math.pow(0.002, dtSec);
    if (Math.abs(this.knockbackVx) < 4) this.knockbackVx = 0;
    if (Math.abs(this.knockbackVy) < 4) this.knockbackVy = 0;

    // Substep movement (especially dash) so player never tunnels through castle capsule
    const stepX = vx * dtSec;
    const stepY = vy * dtSec;
    const stepDist = Math.hypot(stepX, stepY);
    const substeps = Math.max(1, Math.ceil(stepDist / 10));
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

    if (this.invulnRemainingMs > 0 && this.dashActiveRemainingMs <= 0) {
      this.sprite.setAlpha(Math.floor(this.invulnRemainingMs / 75) % 2 === 0 ? 0.45 : 1);
    } else if (this.dashActiveRemainingMs <= 0) {
      this.sprite.setAlpha(1);
    }

    if (this.attackActiveRemainingMs <= 0) {
      const moving = Math.hypot(inputX, inputY) > 0.08 || this.dashActiveRemainingMs > 0;
      const targetAnim = moving ? 'warrior_run' : 'warrior_idle';
      if (
        this.scene.anims.exists(targetAnim) &&
        this.sprite.anims.currentAnim?.key !== targetAnim
      ) {
        this.sprite.play(targetAnim, true);
      }
    }

    this.syncVisuals();
  }

  private spawnDashGhost(): void {
    const texKey = this.sprite.texture.key;
    const ghost = this.scene.add.sprite(this.x, this.y, texKey, this.sprite.frame.name);
    ghost.setFlipX(this.sprite.flipX);
    ghost.setTint(0x99dcff);
    ghost.setAlpha(0.45);
    ghost.setDepth(this.y - 2);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 170,
      onComplete: () => ghost.destroy(),
    });
  }

  private syncVisuals(): void {
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    this.sprite.setDepth(this.y);
    this.shadow.setPosition(Math.round(this.x), Math.round(this.y + 22));
    this.shadow.setDepth(this.y - 1);
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
  }
}
