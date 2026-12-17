import Phaser from 'phaser';
import { GAME_CONFIG } from '../config';
import { Boss } from '../entities/Boss';
import { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { SoundManager } from '../managers/SoundManager';
import {
  BoxObstacle,
  CircleObstacle,
  HorizontalCapsuleObstacle,
  IslandPlayBounds,
  pointHitsBox,
  pointHitsHorizontalCapsule,
} from '../world/WorldCollision';

export interface Projectile {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  friendly: boolean;
  lifeMs: number;
}

export class CombatSystem {
  private scene: Phaser.Scene;
  private sound: SoundManager;
  public projectiles: Projectile[] = [];

  constructor(scene: Phaser.Scene, sound: SoundManager) {
    this.scene = scene;
    this.sound = sound;
  }

  public clearProjectiles(): void {
    for (const p of this.projectiles) {
      p.sprite.destroy();
    }
    this.projectiles = [];
  }

  public spawnArrow(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    friendly: boolean
  ): void {
    const sprite = this.scene.add.image(x, y, 'blue_arrow');
    sprite.setScale(0.75);
    sprite.setRotation(angle);
    sprite.setDepth(y + 20);
    if (!friendly) {
      sprite.setTint(0xff9b7a);
    }

    this.projectiles.push({
      sprite,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      friendly,
      lifeMs: 2400,
    });
    this.sound.playBowShoot();
  }

  public performPlayerSlash(
    player: Player,
    aimAngle: number,
    enemies: Enemy[],
    boss: Boss | null,
    onEnemyKilled: (enemy: Enemy) => void,
    onBossDamaged: () => void,
    onHeavyHitImpact: () => void
  ): void {
    this.sound.playSwordSwing();

    const halfArcRad = Phaser.Math.DegToRad(GAME_CONFIG.player.swordArcDeg / 2);
    let landedAny = false;

    for (const enemy of enemies) {
      if (enemy.dead) continue;
      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= player.swordRange + enemy.radius) {
        const angleToEnemy = Math.atan2(dy, dx);
        const diff = Math.abs(Phaser.Math.Angle.Wrap(angleToEnemy - aimAngle));
        if (diff <= halfArcRad || dist < 36) {
          landedAny = true;
          const killed = enemy.takeDamage(player.swordDamage, player.x, player.y, 330);
          this.spawnHitParticles(enemy.x, enemy.y, killed ? 0x8be063 : 0xffe89c, killed ? 10 : 6);
          if (killed) {
            this.sound.playEnemyDeath();
            onEnemyKilled(enemy);
          } else {
            this.sound.playEnemyHit();
          }
        }
      }
    }

    if (boss && !boss.dead) {
      const dx = boss.x - player.x;
      const dy = boss.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= player.swordRange + boss.radius + 10) {
        const angleToBoss = Math.atan2(dy, dx);
        const diff = Math.abs(Phaser.Math.Angle.Wrap(angleToBoss - aimAngle));
        if (diff <= halfArcRad || dist < 50) {
          landedAny = true;
          boss.takeDamage(player.swordDamage, player.x, player.y);
          this.spawnHitParticles(boss.x, boss.y, 0xffd275, 8);
          this.sound.playEnemyHit();
          onBossDamaged();
        }
      }
    }

    if (landedAny) {
      onHeavyHitImpact();
    }
  }

  public updateProjectiles(
    dtSec: number,
    player: Player,
    enemies: Enemy[],
    boss: Boss | null,
    obstacles: CircleObstacle[],
    bounds: IslandPlayBounds,
    onPlayerHit: (fromX: number, fromY: number, damage: number) => void,
    onEnemyKilled: (killed: Enemy) => void,
    capsules: HorizontalCapsuleObstacle[] = [],
    boxes: BoxObstacle[] = []
  ): void {
    const dtMs = dtSec * 1000;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.lifeMs -= dtMs;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.sprite.setPosition(Math.round(p.x), Math.round(p.y));
      p.sprite.setDepth(p.y + 20);

      let remove =
        p.lifeMs <= 0 ||
        p.x < bounds.minX - 80 ||
        p.x > bounds.maxX + 80 ||
        p.y < bounds.minY - 80 ||
        p.y > bounds.maxY + 80;

      if (!remove) {
        for (const obs of obstacles) {
          if (obs.kind === 'tower' && p.friendly) continue;
          if (Math.hypot(p.x - obs.x, p.y - obs.y) < obs.radius + 4) {
            this.spawnHitParticles(p.x, p.y, 0xd4c8b0, 4);
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (const cap of capsules) {
          if (pointHitsHorizontalCapsule(p.x, p.y, 4, cap)) {
            this.spawnHitParticles(p.x, p.y, 0xc9c3b8, 5);
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (const box of boxes) {
          if (box.kind === 'archery' && p.friendly) continue;
          if (pointHitsBox(p.x, p.y, 4, box)) {
            this.spawnHitParticles(p.x, p.y, 0xc9c3b8, 5);
            remove = true;
            break;
          }
        }
      }

      if (!remove && p.friendly) {
        for (const enemy of enemies) {
          if (enemy.dead) continue;
          if (Math.hypot(p.x - enemy.x, p.y - enemy.y) <= enemy.radius + 12) {
            const killed = enemy.takeDamage(p.damage, p.x - p.vx, p.y - p.vy, 175);
            this.spawnHitParticles(enemy.x, enemy.y, 0xb8ecff, 6);
            if (killed) {
              this.sound.playEnemyDeath();
              onEnemyKilled(enemy);
            } else {
              this.sound.playEnemyHit();
            }
            remove = true;
            break;
          }
        }
        if (!remove && boss && !boss.dead) {
          if (Math.hypot(p.x - boss.x, p.y - boss.y) <= boss.radius + 12) {
            boss.takeDamage(p.damage, p.x - p.vx, p.y - p.vy);
            this.spawnHitParticles(boss.x, boss.y, 0xb8ecff, 6);
            this.sound.playEnemyHit();
            remove = true;
          }
        }
      } else if (!remove && !p.friendly) {
        if (Math.hypot(p.x - player.x, p.y - player.y) <= player.radius + 9) {
          onPlayerHit(p.x - p.vx, p.y - p.vy, p.damage);
          this.spawnHitParticles(player.x, player.y, 0xff6b6b, 6);
          remove = true;
        }
      }

      if (remove) {
        p.sprite.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  public spawnHitParticles(x: number, y: number, color: number, count = 6): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Phaser.Math.Between(50, 155);
      const px = this.scene.add.image(x, y, 'particle_px');
      px.setTint(color);
      px.setDepth(y + 35);
      this.scene.tweens.add({
        targets: px,
        x: x + Math.cos(angle) * speed * 0.3,
        y: y + Math.sin(angle) * speed * 0.3,
        alpha: 0,
        scale: 0.4,
        duration: Phaser.Math.Between(180, 320),
        ease: 'Quad.easeOut',
        onComplete: () => px.destroy(),
      });
    }
  }

  public spawnSlamShockwave(x: number, y: number, radius: number): void {
    const ring = this.scene.add.circle(x, y + 12, 18);
    ring.setStrokeStyle(4, 0xffb347, 0.95);
    ring.setDepth(y - 1);
    this.scene.tweens.add({
      targets: ring,
      radius: radius,
      alpha: 0,
      duration: 300,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
    this.spawnHitParticles(x, y + 12, 0xffa447, 16);
  }
}
