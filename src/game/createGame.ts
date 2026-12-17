import Phaser from 'phaser';
import { ResolvedAssetStatus } from './assets/AssetCatalog';
import { HUDState } from './config';
import { SaveManager } from './managers/SaveManager';
import { SoundManager } from './managers/SoundManager';
import { IslandScene } from './scenes/IslandScene';

export interface IslandGameHandle {
  game: Phaser.Game;
  scene: IslandScene;
  destroy: () => void;
}

export function createIslandGame(
  parent: HTMLElement,
  onHUDUpdate: (state: HUDState) => void,
  onAssetsUpdated?: (statuses: ResolvedAssetStatus[]) => void
): IslandGameHandle {
  const save = SaveManager.load();
  const soundManager = new SoundManager(save.muted);
  const scene = new IslandScene(soundManager, onHUDUpdate, onAssetsUpdated);

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent,
    width: parent.clientWidth || window.innerWidth,
    height: parent.clientHeight || window.innerHeight,
    backgroundColor: '#47aba9',
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [scene],
  };

  const game = new Phaser.Game(config);

  return {
    game,
    scene,
    destroy: () => {
      scene.shutdown();
      game.destroy(true);
    },
  };
}
