import { EnemyType, GAME_CONFIG } from '../config';

export interface WavePlan {
  wave: number;
  label: string;
  queue: EnemyType[];
  spawnBoss: boolean;
  hpMultiplier: number;
}

export class WaveManager {
  public currentWave: number = 1;
  public endlessMode: boolean = false;
  public spawnQueue: EnemyType[] = [];
  public spawnTimerMs: number = 0;
  public pendingBossSpawn: boolean = false;
  public hpMultiplier: number = 1;

  public reset(endless = false): void {
    this.currentWave = 1;
    this.endlessMode = endless;
    this.spawnQueue = [];
    this.spawnTimerMs = 0;
    this.pendingBossSpawn = false;
    this.hpMultiplier = 1;
  }

  public buildWave(waveNumber: number): WavePlan {
    this.currentWave = waveNumber;
    const defs = GAME_CONFIG.waves.definitions;

    if (waveNumber <= defs.length) {
      const d = defs[waveNumber - 1];
      const queue = this.interleaveTypes(d.goblins, d.archers, d.lancers);
      this.spawnQueue = [...queue];
      this.pendingBossSpawn = d.boss;
      this.hpMultiplier = 1 + (waveNumber - 1) * 0.08;
      this.spawnTimerMs = 600;
      return {
        wave: d.wave,
        label: d.label,
        queue,
        spawnBoss: d.boss,
        hpMultiplier: this.hpMultiplier,
      };
    }

    // Endless Mode (Wave 6+): Gradually increasing counts, tougher HP, boss every 5 waves
    const extra = waveNumber - defs.length;
    const total = 20 + extra * 4;
    const goblins = Math.ceil(total * 0.4);
    const archers = Math.ceil(total * 0.32);
    const lancers = Math.max(2, total - goblins - archers);
    const spawnBoss = waveNumber % 5 === 0;
    const queue = this.interleaveTypes(goblins, archers, lancers);

    this.spawnQueue = [...queue];
    this.pendingBossSpawn = spawnBoss;
    this.hpMultiplier = 1.28 + extra * 0.14;
    this.spawnTimerMs = 500;

    return {
      wave: waveNumber,
      label: spawnBoss
        ? `Wave ${waveNumber} · Warlord's Return`
        : `Wave ${waveNumber} · Endless Siege`,
      queue,
      spawnBoss,
      hpMultiplier: this.hpMultiplier,
    };
  }

  private interleaveTypes(goblins: number, archers: number, lancers: number): EnemyType[] {
    const list: EnemyType[] = [];
    let g = goblins;
    let a = archers;
    let l = lancers;
    while (g > 0 || a > 0 || l > 0) {
      if (g > 0) {
        list.push('goblin');
        g--;
      }
      if (a > 0) {
        list.push('archer');
        a--;
      }
      if (l > 0) {
        list.push('lancer');
        l--;
      }
    }
    return list;
  }

  public getRemainingToSpawn(): number {
    return this.spawnQueue.length + (this.pendingBossSpawn ? 1 : 0);
  }
}
