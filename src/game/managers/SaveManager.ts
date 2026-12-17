import { SaveData } from '../config';

const STORAGE_KEY = 'island_watch_save_v1';

const DEFAULT_SAVE: SaveData = {
  highestWave: 0,
  bestSurvivalTime: 0,
  highestKills: 0,
  muted: false,
};

export class SaveManager {
  public static load(): SaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SAVE };
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        highestWave: typeof parsed.highestWave === 'number' ? parsed.highestWave : 0,
        bestSurvivalTime:
          typeof parsed.bestSurvivalTime === 'number' ? parsed.bestSurvivalTime : 0,
        highestKills: typeof parsed.highestKills === 'number' ? parsed.highestKills : 0,
        muted: Boolean(parsed.muted),
      };
    } catch {
      return { ...DEFAULT_SAVE };
    }
  }

  public static saveRecords(wave: number, survivalTime: number, kills: number): {
    data: SaveData;
    isNewRecord: { wave: boolean; time: boolean; kills: boolean };
  } {
    const current = this.load();
    const isNewRecord = {
      wave: wave > current.highestWave,
      time: Math.floor(survivalTime) > Math.floor(current.bestSurvivalTime),
      kills: kills > current.highestKills,
    };

    const next: SaveData = {
      ...current,
      highestWave: Math.max(current.highestWave, wave),
      bestSurvivalTime: Math.max(current.bestSurvivalTime, Math.floor(survivalTime)),
      highestKills: Math.max(current.highestKills, kills),
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }

    return { data: next, isNewRecord };
  }

  public static setMuted(muted: boolean): void {
    const current = this.load();
    current.muted = muted;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Ignore storage quota issues
    }
  }
}
