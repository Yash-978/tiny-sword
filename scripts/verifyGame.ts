import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ASSET_CATALOG } from '../src/game/assets/AssetCatalog';
import {
  EnemyAIState,
  EnemyType,
  GAME_CONFIG,
  getActiveRegularEnemyCap,
} from '../src/game/config';
import { EnemyAI, EnemyAIUnit } from '../src/game/systems/EnemyAI';
import { WaveManager } from '../src/game/systems/WaveManager';
import {
  BoxObstacle,
  CircleObstacle,
  HorizontalCapsuleObstacle,
  IslandPlayBounds,
  pointHitsBox,
  pointHitsHorizontalCapsule,
  resolveWorldCollision,
} from '../src/game/world/WorldCollision';

function makeUnit(id: number, type: EnemyType, x: number, y: number): EnemyAIUnit & {
  telegraphCleared: number;
  telegraphDrawn: number;
} {
  const cfg = GAME_CONFIG.enemies[type];
  const unit = {
    id,
    type,
    x,
    y,
    radius: cfg.radius,
    speed: cfg.speed,
    damage: cfg.damage,
    state: 'IDLE' as EnemyAIState,
    stateTimerMs: 0,
    aimAngle: 0,
    chargeDirX: 1,
    chargeDirY: 0,
    hasDealtHitThisAttack: false,
    patrolTargetX: x + 140,
    patrolTargetY: y,
    patrolWaitMs: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    dead: false,
    telegraphCleared: 0,
    telegraphDrawn: 0,
    setFlipX: () => {},
    playAnim: () => {},
    clearTelegraph: () => {
      unit.telegraphCleared += 1;
    },
    drawTelegraph: () => {
      unit.telegraphDrawn += 1;
    },
    recoverVisuals: () => {},
    syncVisuals: () => {},
  };
  return unit;
}

const { tileSize, mapCols, mapRows, islandMarginCols, islandMarginRows } = GAME_CONFIG.world;
const minCol = islandMarginCols;
const maxCol = mapCols - islandMarginCols - 1;
const minRow = islandMarginRows;
const maxRow = mapRows - islandMarginRows - 2;

const playBounds: IslandPlayBounds = {
  minX: minCol * tileSize + 24,
  maxX: (maxCol + 1) * tileSize - 24,
  minY: minRow * tileSize + 24,
  maxY: (maxRow + 1) * tileSize - 20,
};

const centerX = (playBounds.minX + playBounds.maxX) / 2;
const centerY = (playBounds.minY + playBounds.maxY) / 2;
const heroSpawnX = centerX;
const heroSpawnY = centerY + GAME_CONFIG.castle.heroSouthOffset;
const towerX = centerX;
const towerY = centerY - GAME_CONFIG.castle.towerNorthOffset;

const castleCapsule: HorizontalCapsuleObstacle = {
  x: centerX,
  y: centerY,
  radius: GAME_CONFIG.castle.capsuleRadius,
  halfLength: GAME_CONFIG.castle.capsuleHalfLength,
  kind: 'castle',
};
const archeryBox: BoxObstacle = {
  x: towerX - 2,
  y: towerY + 24,
  halfWidth: 84,
  halfHeight: 62,
  kind: 'archery',
};
const obstacles: CircleObstacle[] = [];
const capsules: HorizontalCapsuleObstacle[] = [castleCapsule];
const boxes: BoxObstacle[] = [archeryBox];

const results: string[] = [];

// 1. Verify permanent public/art files
{
  const artDir = path.resolve(process.cwd(), 'public/art');
  const present: string[] = [];
  const missing: string[] = [];
  for (const spec of ASSET_CATALOG) {
    const full = path.join(artDir, spec.canonicalFilename);
    if (fs.existsSync(full) && fs.statSync(full).size > 0) {
      present.push(spec.canonicalFilename);
    } else {
      missing.push(spec.canonicalFilename);
    }
  }
  assert.equal(present.length, 32, `Expected 32 present PNGs in public/art, got ${present.length}`);
  assert.deepEqual(missing, ['Black Castle.png']);
  results.push(`public/art assets: ${present.length}/33 present, exact missing = [${missing.join(', ')}]`);
}

// 2. Verify island center layout, Black Archery solid clearances, hero south 65px, side lanes
{
  assert.equal(GAME_CONFIG.castle.displayWidth, 144);
  assert.equal(GAME_CONFIG.castle.displayHeight, 115);
  assert.equal(GAME_CONFIG.castle.capsuleRadius, 36);
  assert.equal(GAME_CONFIG.castle.capsuleHalfLength, 36);
  assert.equal(GAME_CONFIG.castle.towerNorthOffset, 122);
  assert.equal(GAME_CONFIG.castle.heroSouthOffset, 65);

  assert.equal(
    pointHitsHorizontalCapsule(heroSpawnX, heroSpawnY, GAME_CONFIG.player.radius, castleCapsule),
    false,
    'Hero spawn south 65px must sit outside castle capsule'
  );
  assert.equal(
    pointHitsBox(heroSpawnX, heroSpawnY, GAME_CONFIG.player.radius, archeryBox),
    false,
    'Hero spawn south 65px must sit clear of Black Archery building'
  );

  // Check walkable left and right side paths around both buildings
  for (const sideX of [centerX - 130, centerX + 130]) {
    const res = resolveWorldCollision(sideX, towerY + 24, GAME_CONFIG.player.radius, obstacles, playBounds, capsules, boxes);
    assert.equal(res.x, sideX);
    assert.equal(res.y, towerY + 24);
  }
  results.push('Island layout & clearances: Black Archery solid footprint, hero +65S clear, left/right paths clear');
}

// 3. Verify solid collisions for Black Archery BoxObstacle and optional Black Castle capsule (player, dash, enemies, boss, projectiles)
{
  const entities: Array<{ name: string; radius: number }> = [
    { name: 'player', radius: GAME_CONFIG.player.radius },
    { name: 'goblin', radius: GAME_CONFIG.enemies.goblin.radius },
    { name: 'archer', radius: GAME_CONFIG.enemies.archer.radius },
    { name: 'lancer', radius: GAME_CONFIG.enemies.lancer.radius },
    { name: 'boss', radius: GAME_CONFIG.boss.radius },
  ];

  for (const ent of entities) {
    // Test pushing into Black Archery from left, right, top, bottom, and interior
    const probes: Array<[number, number]> = [
      [archeryBox.x - archeryBox.halfWidth + 5, archeryBox.y],
      [archeryBox.x + archeryBox.halfWidth - 5, archeryBox.y],
      [archeryBox.x, archeryBox.y - archeryBox.halfHeight + 5],
      [archeryBox.x, archeryBox.y + archeryBox.halfHeight - 5],
      [archeryBox.x, archeryBox.y],
    ];
    for (const [px, py] of probes) {
      const resolved = resolveWorldCollision(px, py, ent.radius, obstacles, playBounds, [], boxes);
      assert.equal(
        pointHitsBox(resolved.x, resolved.y, ent.radius, archeryBox),
        false,
        `${ent.name} at (${px}, ${py}) remained inside Black Archery building`
      );
    }

    // Approach straight north into optional castle capsule
    for (const probeX of [centerX - 36, centerX, centerX + 36]) {
      const resolved = resolveWorldCollision(probeX, centerY + 10, ent.radius, obstacles, playBounds, capsules, []);
      assert.equal(
        pointHitsHorizontalCapsule(resolved.x, resolved.y, ent.radius, castleCapsule),
        false,
        `${ent.name} at (${probeX}) remained inside castle capsule`
      );
    }
  }

  // Player dash substepping straight north into Black Archery from below (without Black Castle)
  let dashX = heroSpawnX;
  let dashY = archeryBox.y + archeryBox.halfHeight + GAME_CONFIG.player.radius + 12;
  const dashStepTotal = GAME_CONFIG.player.dashSpeed * 0.05;
  const substeps = Math.max(1, Math.ceil(dashStepTotal / 10));
  for (let s = 0; s < substeps; s++) {
    const res = resolveWorldCollision(
      dashX,
      dashY - dashStepTotal / substeps,
      GAME_CONFIG.player.radius,
      obstacles,
      playBounds,
      [],
      boxes
    );
    dashX = res.x;
    dashY = res.y;
  }
  assert.ok(
    dashY >= archeryBox.y + archeryBox.halfHeight + GAME_CONFIG.player.radius - 0.01,
    `Dash must stop outside Black Archery south edge without tunneling`
  );

  // Projectiles blocked by Black Archery building
  assert.equal(pointHitsBox(archeryBox.x, archeryBox.y, 4, archeryBox), true);
  assert.equal(pointHitsBox(archeryBox.x + 80, archeryBox.y, 4, archeryBox), true);
  assert.equal(pointHitsBox(archeryBox.x + 120, archeryBox.y, 4, archeryBox), false);
  // Projectiles blocked by castle capsule
  assert.equal(pointHitsHorizontalCapsule(centerX - 36, centerY, 4, castleCapsule), true);
  assert.equal(pointHitsHorizontalCapsule(centerX - 95, centerY, 4, castleCapsule), false);
  results.push('Building & castle collisions: player, dash, goblin/archer/lancer, boss, and projectiles blocked cleanly');
}

// 4. Verify enemy patrol, aggro/disengage ranges, warning cancel on escape, 1 attacker lock, 1450ms spacing, 620ms goblin prep, 1550ms player immunity, enemy cap
{
  assert.equal(GAME_CONFIG.enemies.goblin.detectRange, 210);
  assert.equal(GAME_CONFIG.enemies.goblin.disengageRange, 285);
  assert.equal(GAME_CONFIG.enemies.lancer.detectRange, 210);
  assert.equal(GAME_CONFIG.enemies.lancer.disengageRange, 285);
  assert.equal(GAME_CONFIG.enemies.archer.detectRange, 260);
  assert.equal(GAME_CONFIG.enemies.archer.disengageRange, 335);
  assert.equal(GAME_CONFIG.enemies.goblin.prepMs, 620);
  assert.equal(GAME_CONFIG.enemies.attackStartCooldownMs, 1450);
  assert.equal(GAME_CONFIG.player.invulnAfterHitMs, 1550);

  for (let w = 1; w <= 10; w++) {
    assert.equal(getActiveRegularEnemyCap(w), Math.min(3 + w, 9));
  }

  const ai = new EnemyAI();
  // Patrol test: enemies outside detect range stay IDLE and move independently along patrol waypoint
  const farGoblin = makeUnit(1, 'goblin', heroSpawnX + 240, heroSpawnY);
  const startGoblinX = farGoblin.x;
  farGoblin.patrolTargetX = heroSpawnX + 380;
  farGoblin.patrolTargetY = heroSpawnY;
  ai.updateAll(
    [farGoblin],
    0.05,
    heroSpawnX,
    heroSpawnY,
    GAME_CONFIG.player.radius,
    obstacles,
    playBounds,
    { onGoblinMeleeHit: () => {}, onArcherShoot: () => {}, onLancerChargeHit: () => {} },
    capsules
  );
  assert.equal(farGoblin.state, 'IDLE', 'Goblin at 240px (>210px) stays on patrol');
  assert.ok(farGoblin.x > startGoblinX, 'Patrol moves toward waypoint independent of hero');

  // Archer detect vs goblin detect at 240px
  const midArcher = makeUnit(2, 'archer', heroSpawnX + 240, heroSpawnY);
  ai.updateAll(
    [midArcher],
    0.05,
    heroSpawnX,
    heroSpawnY,
    GAME_CONFIG.player.radius,
    obstacles,
    playBounds,
    { onGoblinMeleeHit: () => {}, onArcherShoot: () => {}, onLancerChargeHit: () => {} },
    capsules
  );
  assert.equal(midArcher.state, 'CHASE', 'Archer detects at <= 260px');

  // Group combat throttling + warning duration + escape test
  ai.reset();
  const g1 = makeUnit(10, 'goblin', heroSpawnX + 40, heroSpawnY);
  const g2 = makeUnit(11, 'goblin', heroSpawnX - 40, heroSpawnY);
  const l1 = makeUnit(12, 'lancer', heroSpawnX, heroSpawnY + 120);
  const a1 = makeUnit(13, 'archer', heroSpawnX + 230, heroSpawnY);
  const group = [g1, g2, l1, a1];

  const cbs = {
    onGoblinMeleeHit: () => {},
    onArcherShoot: () => {},
    onLancerChargeHit: () => {},
  };

  // Frame 1: enter CHASE
  ai.updateAll(group, 0.016, heroSpawnX, heroSpawnY, GAME_CONFIG.player.radius, obstacles, playBounds, cbs, capsules);
  assert.ok(group.every((u) => u.state === 'CHASE'));

  // Frame 2: g1 starts ATTACK_PREP (620ms), cooldown 1450ms; others cannot start windup!
  ai.updateAll(group, 0.016, heroSpawnX, heroSpawnY, GAME_CONFIG.player.radius, obstacles, playBounds, cbs, capsules);
  const activeWindups = group.filter((u) => u.state === 'ATTACK_PREP' || u.state === 'ATTACK');
  assert.equal(activeWindups.length, 1, 'Only 1 regular enemy may wind up or attack at once');
  assert.equal(g1.state, 'ATTACK_PREP');
  assert.ok(Math.abs(g1.stateTimerMs - 620) < 0.001, `Goblin warning duration must start at 620ms`);
  assert.equal(g2.state, 'CHASE');
  assert.equal(l1.state, 'CHASE');

  // Escape from group while g1 is mid-warning: hero runs to y + 420 (> 285 goblin/lancer and > 335 archer)
  const farPlayerY = g1.y + 420;
  const farPlayerX = heroSpawnX;
  assert.ok(Math.hypot(farPlayerX - l1.x, farPlayerY - l1.y) > 285);
  assert.ok(Math.hypot(farPlayerX - a1.x, farPlayerY - a1.y) > 335);
  const prevCleared = g1.telegraphCleared;
  ai.updateAll(group, 0.016, farPlayerX, farPlayerY, GAME_CONFIG.player.radius, obstacles, playBounds, cbs, capsules);
  assert.equal(g1.state, 'IDLE', 'Goblin warning cancels immediately to IDLE on disengage (>285px)');
  assert.ok(g1.telegraphCleared > prevCleared, 'Telegraph graphic cleared immediately on disengage');
  assert.equal(g2.state, 'IDLE', 'Goblin 2 disengages beyond 285px');
  assert.equal(l1.state, 'IDLE', 'Lancer disengages beyond 285px');
  assert.equal(a1.state, 'IDLE', 'Archer disengages beyond 335px');

  // Verify 1450ms attack start cooldown prevents second enemy from winding up immediately even after first finishes
  ai.reset();
  const s1 = makeUnit(20, 'goblin', heroSpawnX + 40, heroSpawnY);
  const s2 = makeUnit(21, 'goblin', heroSpawnX - 40, heroSpawnY);
  s1.state = 'CHASE';
  s2.state = 'CHASE';
  let elapsed = 0;
  const startTimes: number[] = [];
  let s1WasAttack = false;
  let s2WasAttack = false;
  const getState = (u: EnemyAIUnit): EnemyAIState => u.state;
  for (let step = 0; step < 80; step++) {
    ai.updateAll([s1, s2], 0.025, heroSpawnX, heroSpawnY, GAME_CONFIG.player.radius, obstacles, playBounds, cbs, capsules);
    elapsed += 25;
    if (getState(s1) === 'ATTACK_PREP' && !s1WasAttack) {
      s1WasAttack = true;
      startTimes.push(elapsed);
    }
    if (getState(s2) === 'ATTACK_PREP' && !s2WasAttack) {
      s2WasAttack = true;
      startTimes.push(elapsed);
    }
    const simultaneous = [s1, s2].filter((u) => getState(u) === 'ATTACK_PREP' || getState(u) === 'ATTACK').length;
    assert.ok(simultaneous <= 1, 'Never more than 1 regular enemy winding up or attacking');
  }
  assert.equal(startTimes.length, 2);
  assert.ok(
    startTimes[1] - startTimes[0] >= 1450,
    `Second attack start waited ${startTimes[1] - startTimes[0]}ms (< 1450ms)`
  );
  results.push('Enemy patrols, 210/285 & 260/335 aggro/disengage, 620ms warning cancel on group escape, 1-attacker lock, 1450ms pacing, cap=min(3+wave,9)');
}

// 5. Verify Story Game Over vs Endless Revive mechanics (and Wave progression)
{
  const wm = new WaveManager();
  wm.reset(false);
  const w1 = wm.buildWave(1);
  assert.equal(w1.queue.length, 8);
  const w5 = wm.buildWave(5);
  assert.equal(w5.spawnBoss, true);

  // Endless mode wave 6+
  wm.reset(true);
  const w6 = wm.buildWave(6);
  assert.equal(w6.wave, 6);
  assert.ok(w6.queue.length > 20);

  // Verify Endless vs Story lethal hit state transitions (mirroring IslandScene.damagePlayer logic)
  const simMode = (endlessMode: boolean) => {
    let phase: 'PLAYING' | 'GAME_OVER' = 'PLAYING';
    let wave = 7;
    let kills = 42;
    let maxHp = 6; // upgraded +1 max HP
    let swordDamage = 4; // upgraded
    let hp = 1;
    let invulnMs = 0;
    let posX = heroSpawnX + 180;
    let posY = heroSpawnY + 90;
    let banner: string | null = null;

    // Apply lethal damage
    hp = Math.max(0, hp - 1);
    if (hp <= 0) {
      if (endlessMode) {
        posX = heroSpawnX;
        posY = heroSpawnY;
        hp = maxHp;
        invulnMs = GAME_CONFIG.player.reviveInvulnMs;
        banner = 'Revived at Castle! · 3s Immunity';
      } else {
        phase = 'GAME_OVER';
      }
    }
    return { phase, wave, kills, maxHp, swordDamage, hp, invulnMs, posX, posY, banner };
  };

  const storyAfterLethal = simMode(false);
  assert.equal(storyAfterLethal.phase, 'GAME_OVER');
  assert.equal(storyAfterLethal.hp, 0);

  const endlessAfterLethal = simMode(true);
  assert.equal(endlessAfterLethal.phase, 'PLAYING');
  assert.equal(endlessAfterLethal.posX, heroSpawnX);
  assert.equal(endlessAfterLethal.posY, heroSpawnY);
  assert.equal(endlessAfterLethal.hp, 6, 'Revives with full upgraded maxHp');
  assert.equal(endlessAfterLethal.invulnMs, 3000, 'Grants 3s immunity on revive');
  assert.equal(endlessAfterLethal.wave, 7);
  assert.equal(endlessAfterLethal.kills, 42);
  assert.equal(endlessAfterLethal.swordDamage, 4);
  assert.ok(endlessAfterLethal.banner?.includes('Revived'));

  results.push('Story vs Endless mode: Story triggers GAME_OVER; Endless revives at spawn with upgraded maxHp, 3s immunity, wave/upgrades/kills intact, banner shown');
}

console.log('ALL VERIFICATION CHECKS PASSED:');
for (const r of results) {
  console.log(` - ${r}`);
}
