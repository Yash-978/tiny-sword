export type GamePhase =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'UPGRADE'
  | 'VICTORY'
  | 'GAME_OVER';

export type EnemyType = 'goblin' | 'archer' | 'lancer';

export type EnemyAIState =
  | 'IDLE'
  | 'CHASE'
  | 'ATTACK_PREP'
  | 'ATTACK'
  | 'RECOVERY'
  | 'DEAD';

export interface UpgradeOption {
  id: string;
  title: string;
  description: string;
  category: 'offense' | 'mobility' | 'defense' | 'tower';
  iconKey: string;
  badgeText?: string;
}

export interface SaveData {
  highestWave: number;
  bestSurvivalTime: number;
  highestKills: number;
  muted: boolean;
}

export interface HUDState {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  wave: number;
  totalStoryWaves: number;
  endlessMode: boolean;
  kills: number;
  survivalTime: number;
  enemiesRemaining: number;
  dashCooldownRatio: number;
  attackCooldownRatio: number;
  towerActive: boolean;
  towerLevel: number;
  swordDamage: number;
  swordRange: number;
  attackCooldownMs: number;
  dashCooldownMs: number;
  boss: {
    active: boolean;
    name: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2;
  };
  waveBanner: string | null;
  upgradeChoices: UpgradeOption[];
  isNewRecord: {
    wave: boolean;
    time: boolean;
    kills: boolean;
  };
}

export function getActiveRegularEnemyCap(wave: number): number {
  return Math.min(3 + wave, 9);
}

export const GAME_CONFIG = {
  world: {
    tileSize: 64,
    mapCols: 30,
    mapRows: 22,
    islandMarginCols: 4,
    islandMarginRows: 3,
  },
  castle: {
    displayWidth: 144,
    displayHeight: 115,
    capsuleRadius: 36,
    capsuleHalfLength: 36,
    towerNorthOffset: 122,
    heroSouthOffset: 65,
  },
  player: {
    maxHp: 5,
    speed: 260,
    radius: 18,
    swordDamage: 2,
    swordRange: 84,
    swordArcDeg: 140,
    attackCooldownMs: 380,
    attackActiveMs: 220,
    dashSpeed: 680,
    dashDurationMs: 180,
    dashCooldownMs: 1350,
    invulnAfterHitMs: 1550,
    reviveInvulnMs: 3000,
    knockbackForce: 310,
  },
  enemies: {
    minSpawnDistanceFromPlayer: 320,
    separationRadius: 48,
    separationForce: 170,
    attackStartCooldownMs: 1450,
    patrolSpeedFactor: 0.56,
    goblin: {
      hp: 4,
      speed: 148,
      damage: 1,
      radius: 18,
      detectRange: 210,
      disengageRange: 285,
      attackRange: 52,
      prepMs: 620,
      attackMs: 340,
      recoveryMs: 520,
      knockbackResist: 1.0,
    },
    archer: {
      hp: 3,
      speed: 122,
      damage: 1,
      radius: 17,
      detectRange: 260,
      disengageRange: 335,
      preferredMinRange: 215,
      preferredMaxRange: 310,
      attackRange: 335,
      prepMs: 620,
      attackMs: 220,
      recoveryMs: 950,
      arrowSpeed: 350,
      knockbackResist: 0.9,
    },
    lancer: {
      hp: 6,
      speed: 140,
      chargeSpeed: 465,
      damage: 1,
      radius: 19,
      detectRange: 210,
      disengageRange: 285,
      triggerRange: 205,
      prepMs: 620,
      attackMs: 380,
      recoveryMs: 740,
      knockbackResist: 1.35,
    },
  },
  boss: {
    name: 'Captain Vorn, Black Knight',
    maxHp: 56,
    speed: 135,
    phase2Speed: 172,
    radius: 28,
    damage: 1,
    slamRadius: 132,
    slamPrepMs: 820,
    slamPrepPhase2Ms: 620,
    chargeSpeed: 500,
    chargePrepMs: 680,
    chargePrepPhase2Ms: 520,
    chargeDurationMs: 420,
    recoveryMs: 840,
    recoveryPhase2Ms: 590,
  },
  tower: {
    range: 410,
    fireIntervalMs: 1120,
    arrowSpeed: 520,
    arrowDamage: 2,
  },
  waves: {
    initialCount: 3,
    storyTotal: 5,
    spawnIntervalMs: 1250,
    definitions: [
      { wave: 1, label: 'Wave 1 · The Shore Scouts', goblins: 8, archers: 0, lancers: 0, boss: false },
      { wave: 2, label: 'Wave 2 · Rain of Arrows', goblins: 7, archers: 5, lancers: 0, boss: false },
      { wave: 3, label: 'Wave 3 · Iron Lancers', goblins: 7, archers: 5, lancers: 4, boss: false },
      { wave: 4, label: 'Wave 4 · The Red Tide', goblins: 9, archers: 6, lancers: 5, boss: false },
      { wave: 5, label: 'Wave 5 · The Black Warrior', goblins: 3, archers: 2, lancers: 1, boss: true },
    ],
  },
  upgrades: {
    damageIncrement: 1,
    attackSpeedFactor: 0.82,
    minAttackCooldownMs: 170,
    rangeIncrement: 20,
    dashCooldownFactor: 0.78,
    minDashCooldownMs: 480,
    healAmount: 2,
    moveSpeedBonus: 28,
  },
} as const;
