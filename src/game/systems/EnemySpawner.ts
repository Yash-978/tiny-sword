import Phaser from 'phaser';
import { EnemyType, GAME_CONFIG } from '../config';
import { Enemy } from '../entities/Enemy';
import {
  BoxObstacle,
  CircleObstacle,
  HorizontalCapsuleObstacle,
  IslandPlayBounds,
  pointHitsBox,
  pointHitsHorizontalCapsule,
  resolveWorldCollision,
} from '../world/WorldCollision';

export class EnemySpawner {
  private nextId = 1;
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public reset(): void {
    this.nextId = 1;
  }

  public findSafeSpawnPoint(
    playerX: number,
    playerY: number,
    obstacles: CircleObstacle[],
    bounds: IslandPlayBounds,
    capsules: HorizontalCapsuleObstacle[] = [],
    boxes: BoxObstacle[] = []
  ): { x: number; y: number } {
    const pad = 48;
    const minDist = GAME_CONFIG.enemies.minSpawnDistanceFromPlayer;

    for (let attempt = 0; attempt < 35; attempt++) {
      const side = Math.floor(Math.random() * 4);
      let x = bounds.minX + pad;
      let y = bounds.minY + pad;

      if (side === 0) {
        x = Phaser.Math.Between(bounds.minX + pad, bounds.maxX - pad);
        y = Phaser.Math.Between(bounds.minY + pad, bounds.minY + 140);
      } else if (side === 1) {
        x = Phaser.Math.Between(bounds.minX + pad, bounds.maxX - pad);
        y = Phaser.Math.Between(bounds.maxY - 140, bounds.maxY - pad);
      } else if (side === 2) {
        x = Phaser.Math.Between(bounds.minX + pad, bounds.minX + 150);
        y = Phaser.Math.Between(bounds.minY + pad, bounds.maxY - pad);
      } else {
        x = Phaser.Math.Between(bounds.maxX - 150, bounds.maxX - pad);
        y = Phaser.Math.Between(bounds.minY + pad, bounds.maxY - pad);
      }

      if (Math.hypot(x - playerX, y - playerY) < minDist) {
        continue;
      }

      let blocked = false;
      for (const obs of obstacles) {
        if (Math.hypot(x - obs.x, y - obs.y) < obs.radius + 32) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (const cap of capsules) {
          if (pointHitsHorizontalCapsule(x, y, 28, cap)) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) {
        for (const box of boxes) {
          if (pointHitsBox(x, y, 28, box)) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) {
        return { x, y };
      }
    }

    const corners = [
      { x: bounds.minX + 64, y: bounds.minY + 64 },
      { x: bounds.maxX - 64, y: bounds.minY + 64 },
      { x: bounds.minX + 64, y: bounds.maxY - 64 },
      { x: bounds.maxX - 64, y: bounds.maxY - 64 },
    ];
    corners.sort(
      (a, b) =>
        Math.hypot(b.x - playerX, b.y - playerY) - Math.hypot(a.x - playerX, a.y - playerY)
    );
    return corners[0];
  }

  public spawnEnemy(
    type: EnemyType,
    playerX: number,
    playerY: number,
    obstacles: CircleObstacle[],
    bounds: IslandPlayBounds,
    hpMultiplier = 1,
    capsules: HorizontalCapsuleObstacle[] = [],
    boxes: BoxObstacle[] = []
  ): Enemy {
    const pos = this.findSafeSpawnPoint(playerX, playerY, obstacles, bounds, capsules, boxes);
    const enemy = new Enemy(this.scene, this.nextId++, type, pos.x, pos.y, hpMultiplier);

    // Start in independent patrol state; pick an initial patrol target
    enemy.state = 'IDLE';
    const patrolPt = resolveWorldCollision(
      Phaser.Math.Between(bounds.minX + 60, bounds.maxX - 60),
      Phaser.Math.Between(bounds.minY + 60, bounds.maxY - 60),
      enemy.radius + 10,
      obstacles,
      bounds,
      capsules,
      boxes
    );
    enemy.patrolTargetX = patrolPt.x;
    enemy.patrolTargetY = patrolPt.y;

    return enemy;
  }
}
