import { EnemyAIState, EnemyType, GAME_CONFIG } from '../config';
import {
  BoxObstacle,
  CircleObstacle,
  closestPointOnBox,
  closestPointOnHorizontalCapsuleSpine,
  HorizontalCapsuleObstacle,
  IslandPlayBounds,
  resolveWorldCollision,
} from '../world/WorldCollision';

export interface EnemyAIUnit {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  radius: number;
  speed: number;
  damage: number;
  state: EnemyAIState;
  stateTimerMs: number;
  aimAngle: number;
  chargeDirX: number;
  chargeDirY: number;
  hasDealtHitThisAttack: boolean;
  patrolTargetX: number;
  patrolTargetY: number;
  patrolWaitMs: number;
  knockbackVx: number;
  knockbackVy: number;
  dead: boolean;
  setFlipX: (flip: boolean) => void;
  playAnim: (key: string, ignoreIfPlaying?: boolean) => void;
  clearTelegraph: () => void;
  drawTelegraph: (kind: EnemyType, angle: number, dirX: number, dirY: number) => void;
  recoverVisuals: (dtSec: number, dtMs: number) => void;
  syncVisuals: () => void;
}

export interface EnemyAIActionCallbacks<T extends EnemyAIUnit> {
  onGoblinMeleeHit: (enemy: T) => void;
  onArcherShoot: (x: number, y: number, angle: number, damage: number, speed: number) => void;
  onLancerChargeHit: (enemy: T) => void;
}

export class EnemyAI {
  private attackStartCooldownRemainingMs: number = 0;

  public reset(): void {
    this.attackStartCooldownRemainingMs = 0;
  }

  public getAttackStartCooldownRemainingMs(): number {
    return this.attackStartCooldownRemainingMs;
  }

  private pickNewPatrolTarget(
    e: EnemyAIUnit,
    bounds: IslandPlayBounds,
    obstacles: CircleObstacle[],
    capsules: HorizontalCapsuleObstacle[],
    boxes: BoxObstacle[]
  ): void {
    const pad = 48;
    for (let attempt = 0; attempt < 15; attempt++) {
      const tx =
        bounds.minX + pad + Math.random() * Math.max(20, bounds.maxX - bounds.minX - pad * 2);
      const ty =
        bounds.minY + pad + Math.random() * Math.max(20, bounds.maxY - bounds.minY - pad * 2);
      const resolved = resolveWorldCollision(
        tx,
        ty,
        e.radius + 10,
        obstacles,
        bounds,
        capsules,
        boxes
      );
      e.patrolTargetX = resolved.x;
      e.patrolTargetY = resolved.y;
      return;
    }
    e.patrolTargetX = (bounds.minX + bounds.maxX) / 2;
    e.patrolTargetY = bounds.minY + pad;
  }

  private playLancerDirectionalAttack(enemy: EnemyAIUnit, dirX: number, dirY: number): void {
    const angle = Math.atan2(dirY, dirX);
    const deg = (angle * 180) / Math.PI;

    if (deg >= -22.5 && deg < 22.5) {
      enemy.setFlipX(false);
      enemy.playAnim('lancer_attack_right', false);
    } else if (deg >= 22.5 && deg < 67.5) {
      enemy.setFlipX(false);
      enemy.playAnim('lancer_attack_downright', false);
    } else if (deg >= 67.5 && deg < 112.5) {
      enemy.setFlipX(false);
      enemy.playAnim('lancer_attack_down', false);
    } else if (deg >= 112.5 && deg < 157.5) {
      enemy.setFlipX(true);
      enemy.playAnim('lancer_attack_downright', false);
    } else if (deg >= 157.5 || deg < -157.5) {
      enemy.setFlipX(true);
      enemy.playAnim('lancer_attack_right', false);
    } else if (deg >= -157.5 && deg < -112.5) {
      enemy.setFlipX(true);
      enemy.playAnim('lancer_attack_upright', false);
    } else if (deg >= -112.5 && deg < -67.5) {
      enemy.setFlipX(false);
      enemy.playAnim('lancer_attack_up', false);
    } else {
      enemy.setFlipX(false);
      enemy.playAnim('lancer_attack_upright', false);
    }
  }

  public updateAll<T extends EnemyAIUnit>(
    enemies: T[],
    dtSec: number,
    playerX: number,
    playerY: number,
    playerRadius: number,
    obstacles: CircleObstacle[],
    bounds: IslandPlayBounds,
    callbacks: EnemyAIActionCallbacks<T>,
    capsules: HorizontalCapsuleObstacle[] = [],
    boxes: BoxObstacle[] = []
  ): void {
    const dtMs = dtSec * 1000;
    if (this.attackStartCooldownRemainingMs > 0) {
      this.attackStartCooldownRemainingMs = Math.max(
        0,
        this.attackStartCooldownRemainingMs - dtMs
      );
    }

    // Track whether any regular enemy is currently winding up or attacking
    let activeAttackerId: number | null = null;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.dead && (e.state === 'ATTACK_PREP' || e.state === 'ATTACK')) {
        activeAttackerId = e.id;
        break;
      }
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.state === 'DEAD') continue;

      e.recoverVisuals(dtSec, dtMs);

      const cfg = GAME_CONFIG.enemies[e.type];
      const dx = playerX - e.x;
      const dy = playerY - e.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const dirX = dx / dist;
      const dirY = dy / dist;

      // Separation steering from nearby enemies
      let sepX = 0;
      let sepY = 0;
      for (let j = 0; j < enemies.length; j++) {
        if (i === j) continue;
        const other = enemies[j];
        if (other.dead) continue;
        const ox = e.x - other.x;
        const oy = e.y - other.y;
        const oDistSq = ox * ox + oy * oy;
        const minSep = GAME_CONFIG.enemies.separationRadius;
        if (oDistSq > 0.01 && oDistSq < minSep * minSep) {
          const oDist = Math.sqrt(oDistSq);
          const weight = (minSep - oDist) / minSep;
          sepX += (ox / oDist) * weight * GAME_CONFIG.enemies.separationForce;
          sepY += (oy / oDist) * weight * GAME_CONFIG.enemies.separationForce;
        }
      }

      // Determine steering forward direction (toward player if aggro, or patrol waypoint)
      const isAggroState = e.state !== 'IDLE';
      const targetDirX = isAggroState ? dirX : (e.patrolTargetX - e.x) / (Math.hypot(e.patrolTargetX - e.x, e.patrolTargetY - e.y) || 1);
      const targetDirY = isAggroState ? dirY : (e.patrolTargetY - e.y) / (Math.hypot(e.patrolTargetX - e.x, e.patrolTargetY - e.y) || 1);

      // Obstacle avoidance (trees, rocks, tower, and castle capsule)
      let avoidX = 0;
      let avoidY = 0;
      for (let k = 0; k < obstacles.length; k++) {
        const obs = obstacles[k];
        const ox = e.x - obs.x;
        const oy = e.y - obs.y;
        const avoidDist = obs.radius + e.radius + 32;
        const dSq = ox * ox + oy * oy;
        if (dSq > 0.01 && dSq < avoidDist * avoidDist) {
          const d = Math.sqrt(dSq);
          const strength = ((avoidDist - d) / avoidDist) * 195;
          const nx = ox / d;
          const ny = oy / d;
          const tangentSign = nx * targetDirY - ny * targetDirX >= 0 ? 1 : -1;
          avoidX += (nx * 0.7 + -ny * tangentSign * 0.85) * strength;
          avoidY += (ny * 0.7 + nx * tangentSign * 0.85) * strength;
        }
      }
      for (let k = 0; k < capsules.length; k++) {
        const cap = capsules[k];
        const { cx, cy } = closestPointOnHorizontalCapsuleSpine(e.x, cap);
        const ox = e.x - cx;
        const oy = e.y - cy;
        const avoidDist = cap.radius + e.radius + 36;
        const dSq = ox * ox + oy * oy;
        if (dSq > 0.01 && dSq < avoidDist * avoidDist) {
          const d = Math.sqrt(dSq);
          const strength = ((avoidDist - d) / avoidDist) * 230;
          const nx = ox / d;
          const ny = oy / d;
          const tangentSign = nx * targetDirY - ny * targetDirX >= 0 ? 1 : -1;
          avoidX += (nx * 0.6 + -ny * tangentSign * 0.95) * strength;
          avoidY += (ny * 0.6 + nx * tangentSign * 0.95) * strength;
        }
      }
      for (let k = 0; k < boxes.length; k++) {
        const box = boxes[k];
        const { cx, cy } = closestPointOnBox(e.x, e.y, box);
        const ox = e.x - cx;
        const oy = e.y - cy;
        const avoidDist = e.radius + 36;
        const dSq = ox * ox + oy * oy;
        if (dSq > 0.01 && dSq < avoidDist * avoidDist) {
          const d = Math.sqrt(dSq);
          const strength = ((avoidDist - d) / avoidDist) * 230;
          const nx = ox / d;
          const ny = oy / d;
          const tangentSign = nx * targetDirY - ny * targetDirX >= 0 ? 1 : -1;
          avoidX += (nx * 0.6 + -ny * tangentSign * 0.95) * strength;
          avoidY += (ny * 0.6 + nx * tangentSign * 0.95) * strength;
        }
      }

      let moveVx = 0;
      let moveVy = 0;

      // 1. IDLE / INDEPENDENT PATROL
      if (e.state === 'IDLE') {
        e.clearTelegraph();
        if (dist <= cfg.detectRange) {
          e.state = 'CHASE';
        } else {
          const pdx = e.patrolTargetX - e.x;
          const pdy = e.patrolTargetY - e.y;
          const pDist = Math.hypot(pdx, pdy);
          if (e.patrolWaitMs > 0) {
            e.patrolWaitMs = Math.max(0, e.patrolWaitMs - dtMs);
            e.playAnim(`${e.type}_idle`, true);
            if (e.patrolWaitMs <= 0) {
              this.pickNewPatrolTarget(e, bounds, obstacles, capsules, boxes);
            }
          } else if (pDist < 22) {
            e.patrolWaitMs = 550 + Math.random() * 650;
            e.playAnim(`${e.type}_idle`, true);
          } else {
            const pSpeed = e.speed * GAME_CONFIG.enemies.patrolSpeedFactor;
            if (Math.abs(pdx) > 4) e.setFlipX(pdx < 0);
            moveVx = (pdx / pDist) * pSpeed + sepX + avoidX;
            moveVy = (pdy / pDist) * pSpeed + sepY + avoidY;
            e.playAnim(`${e.type}_run`, true);
          }
        }
      }
      // 2. CHASE
      else if (e.state === 'CHASE') {
        e.clearTelegraph();
        if (dist > cfg.disengageRange) {
          // Drop aggro and resume patrol
          e.state = 'IDLE';
          this.pickNewPatrolTarget(e, bounds, obstacles, capsules, boxes);
          e.playAnim(`${e.type}_idle`, true);
        } else {
          if (Math.abs(dx) > 4) e.setFlipX(dx < 0);

          const canStartAttack =
            activeAttackerId === null && this.attackStartCooldownRemainingMs <= 0;

          if (e.type === 'goblin') {
            const gCfg = GAME_CONFIG.enemies.goblin;
            if (dist <= gCfg.attackRange + playerRadius) {
              if (canStartAttack) {
                e.state = 'ATTACK_PREP';
                e.stateTimerMs = gCfg.prepMs;
                e.aimAngle = Math.atan2(dy, dx);
                e.hasDealtHitThisAttack = false;
                activeAttackerId = e.id;
                this.attackStartCooldownRemainingMs = GAME_CONFIG.enemies.attackStartCooldownMs;
                e.playAnim('goblin_idle', true);
              } else {
                // Hold short spacing while waiting for attack turn
                moveVx = sepX + avoidX;
                moveVy = sepY + avoidY;
                e.playAnim('goblin_idle', true);
              }
            } else {
              moveVx = dirX * e.speed + sepX + avoidX;
              moveVy = dirY * e.speed + sepY + avoidY;
              e.playAnim('goblin_run', true);
            }
          } else if (e.type === 'archer') {
            const aCfg = GAME_CONFIG.enemies.archer;
            if (dist < aCfg.preferredMinRange) {
              moveVx = -dirX * e.speed * 0.85 + sepX + avoidX;
              moveVy = -dirY * e.speed * 0.85 + sepY + avoidY;
              e.playAnim('archer_run', true);
            } else if (dist > aCfg.preferredMaxRange) {
              moveVx = dirX * e.speed + sepX + avoidX;
              moveVy = dirY * e.speed + sepY + avoidY;
              e.playAnim('archer_run', true);
            } else if (canStartAttack) {
              e.state = 'ATTACK_PREP';
              e.stateTimerMs = aCfg.prepMs;
              e.aimAngle = Math.atan2(dy, dx);
              e.hasDealtHitThisAttack = false;
              activeAttackerId = e.id;
              this.attackStartCooldownRemainingMs = GAME_CONFIG.enemies.attackStartCooldownMs;
              e.playAnim('archer_shoot', false);
            } else {
              moveVx = sepX + avoidX;
              moveVy = sepY + avoidY;
              e.playAnim('archer_idle', true);
            }
          } else if (e.type === 'lancer') {
            const lCfg = GAME_CONFIG.enemies.lancer;
            if (dist <= lCfg.triggerRange) {
              if (canStartAttack) {
                e.state = 'ATTACK_PREP';
                e.stateTimerMs = lCfg.prepMs;
                e.chargeDirX = dirX;
                e.chargeDirY = dirY;
                e.aimAngle = Math.atan2(dy, dx);
                e.hasDealtHitThisAttack = false;
                activeAttackerId = e.id;
                this.attackStartCooldownRemainingMs = GAME_CONFIG.enemies.attackStartCooldownMs;
                e.playAnim('lancer_idle', true);
              } else {
                moveVx = sepX + avoidX;
                moveVy = sepY + avoidY;
                e.playAnim('lancer_idle', true);
              }
            } else {
              moveVx = dirX * e.speed + sepX + avoidX;
              moveVy = dirY * e.speed + sepY + avoidY;
              e.playAnim('lancer_run', true);
            }
          }
        }
      }
      // 3. ATTACK_PREP (Cancel warning immediately on disengage!)
      else if (e.state === 'ATTACK_PREP') {
        if (dist > cfg.disengageRange) {
          e.clearTelegraph();
          e.state = 'IDLE';
          if (activeAttackerId === e.id) {
            activeAttackerId = null;
          }
          this.pickNewPatrolTarget(e, bounds, obstacles, capsules, boxes);
          e.playAnim(`${e.type}_idle`, true);
        } else {
          e.stateTimerMs -= dtMs;
          if (Math.abs(dx) > 4) e.setFlipX(dx < 0);

          if (e.type === 'archer') {
            e.aimAngle = Math.atan2(dy, dx);
          } else if (e.type === 'lancer' && e.stateTimerMs > 220) {
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
          }
          e.drawTelegraph(e.type, e.aimAngle, e.chargeDirX, e.chargeDirY);

          if (e.stateTimerMs <= 0) {
            e.clearTelegraph();
            e.state = 'ATTACK';
            if (e.type === 'goblin') {
              e.stateTimerMs = GAME_CONFIG.enemies.goblin.attackMs;
              e.playAnim('goblin_attack', false);
            } else if (e.type === 'archer') {
              e.stateTimerMs = GAME_CONFIG.enemies.archer.attackMs;
              callbacks.onArcherShoot(
                e.x,
                e.y,
                e.aimAngle,
                e.damage,
                GAME_CONFIG.enemies.archer.arrowSpeed
              );
              e.hasDealtHitThisAttack = true;
            } else {
              e.stateTimerMs = GAME_CONFIG.enemies.lancer.attackMs;
              this.playLancerDirectionalAttack(e, e.chargeDirX, e.chargeDirY);
            }
          }
        }
      }
      // 4. ATTACK
      else if (e.state === 'ATTACK') {
        e.stateTimerMs -= dtMs;
        if (e.type === 'goblin') {
          moveVx = Math.cos(e.aimAngle) * 155;
          moveVy = Math.sin(e.aimAngle) * 155;
          if (
            !e.hasDealtHitThisAttack &&
            dist <= GAME_CONFIG.enemies.goblin.attackRange + playerRadius + 10
          ) {
            e.hasDealtHitThisAttack = true;
            callbacks.onGoblinMeleeHit(e);
          }
        } else if (e.type === 'lancer') {
          const lCfg = GAME_CONFIG.enemies.lancer;
          moveVx = e.chargeDirX * lCfg.chargeSpeed;
          moveVy = e.chargeDirY * lCfg.chargeSpeed;
          if (!e.hasDealtHitThisAttack && dist <= e.radius + playerRadius + 12) {
            e.hasDealtHitThisAttack = true;
            callbacks.onLancerChargeHit(e);
          }
        }

        if (e.stateTimerMs <= 0) {
          e.state = 'RECOVERY';
          e.stateTimerMs = GAME_CONFIG.enemies[e.type].recoveryMs;
          if (activeAttackerId === e.id) {
            activeAttackerId = null;
          }
          e.playAnim(`${e.type}_idle`, true);
        }
      }
      // 5. RECOVERY
      else if (e.state === 'RECOVERY') {
        e.stateTimerMs -= dtMs;
        moveVx = sepX * 0.5;
        moveVy = sepY * 0.5;
        if (e.stateTimerMs <= 0) {
          e.state = dist <= cfg.disengageRange ? 'CHASE' : 'IDLE';
        }
      }

      moveVx += e.knockbackVx;
      moveVy += e.knockbackVy;
      e.knockbackVx *= Math.pow(0.002, dtSec);
      e.knockbackVy *= Math.pow(0.002, dtSec);
      if (Math.abs(e.knockbackVx) < 3) e.knockbackVx = 0;
      if (Math.abs(e.knockbackVy) < 3) e.knockbackVy = 0;

      const stepX = moveVx * dtSec;
      const stepY = moveVy * dtSec;
      const substeps = Math.max(1, Math.ceil(Math.hypot(stepX, stepY) / 12));
      let curX = e.x;
      let curY = e.y;
      for (let s = 0; s < substeps; s++) {
        const resolved = resolveWorldCollision(
          curX + stepX / substeps,
          curY + stepY / substeps,
          e.radius,
          obstacles,
          bounds,
          capsules,
          boxes
        );
        curX = resolved.x;
        curY = resolved.y;
      }
      e.x = curX;
      e.y = curY;

      e.syncVisuals();
    }
  }
}
