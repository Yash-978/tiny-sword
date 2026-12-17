import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameModals } from './components/GameModals';
import { HUD } from './components/HUD';
import { MobileControls } from './components/MobileControls';
import { ResolvedAssetStatus } from './game/assets/AssetCatalog';
import { GAME_CONFIG, HUDState, SaveData } from './game/config';
import { createIslandGame, IslandGameHandle } from './game/createGame';
import { SaveManager } from './game/managers/SaveManager';

const INITIAL_HUD: HUDState = {
  phase: 'TITLE',
  hp: GAME_CONFIG.player.maxHp,
  maxHp: GAME_CONFIG.player.maxHp,
  wave: 1,
  totalStoryWaves: GAME_CONFIG.waves.storyTotal,
  endlessMode: false,
  kills: 0,
  survivalTime: 0,
  enemiesRemaining: 0,
  dashCooldownRatio: 0,
  attackCooldownRatio: 0,
  towerActive: false,
  towerLevel: 0,
  swordDamage: GAME_CONFIG.player.swordDamage,
  swordRange: GAME_CONFIG.player.swordRange,
  attackCooldownMs: GAME_CONFIG.player.attackCooldownMs,
  dashCooldownMs: GAME_CONFIG.player.dashCooldownMs,
  boss: {
    active: false,
    name: GAME_CONFIG.boss.name,
    hp: 0,
    maxHp: GAME_CONFIG.boss.maxHp,
    phase: 1,
  },
  waveBanner: null,
  upgradeChoices: [],
  isNewRecord: { wave: false, time: false, kills: false },
};

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameHandleRef = useRef<IslandGameHandle | null>(null);
  const [hud, setHud] = useState<HUDState>(INITIAL_HUD);
  const [saveData, setSaveData] = useState<SaveData>(() => SaveManager.load());
  const [muted, setMuted] = useState<boolean>(() => SaveManager.load().muted);
  const [assetStatuses, setAssetStatuses] = useState<ResolvedAssetStatus[]>([]);

  useEffect(() => {
    if (!containerRef.current) return;
    const handle = createIslandGame(
      containerRef.current,
      (nextHud) => {
        setHud(nextHud);
        if (
          nextHud.phase === 'GAME_OVER' ||
          nextHud.phase === 'VICTORY' ||
          nextHud.phase === 'TITLE'
        ) {
          setSaveData(SaveManager.load());
        }
      },
      (statuses) => {
        setAssetStatuses(statuses);
      }
    );
    gameHandleRef.current = handle;

    return () => {
      handle.destroy();
      gameHandleRef.current = null;
    };
  }, []);

  const swordIconUrl = useMemo(() => {
    const btn = assetStatuses.find((s) => s.spec.key === 'sword_btn');
    return btn?.url ?? null;
  }, [assetStatuses]);

  const handleAssetsReloaded = useCallback(async () => {
    if (!gameHandleRef.current) return;
    const updated = await gameHandleRef.current.scene.reloadOriginalAssets();
    setAssetStatuses(updated);
  }, []);

  const handleStartPlay = useCallback((endless: boolean) => {
    gameHandleRef.current?.scene.startNewGame(endless);
  }, []);

  const handleResume = useCallback(() => {
    gameHandleRef.current?.scene.resumeGame();
  }, []);

  const handlePause = useCallback(() => {
    gameHandleRef.current?.scene.pauseGame();
  }, []);

  const handleSelectUpgrade = useCallback((id: string) => {
    gameHandleRef.current?.scene.selectUpgrade(id);
  }, []);

  const handleContinueEndless = useCallback(() => {
    gameHandleRef.current?.scene.continueEndlessMode();
  }, []);

  const handleRestart = useCallback(() => {
    const endless = hud.endlessMode;
    gameHandleRef.current?.scene.startNewGame(endless);
  }, [hud.endlessMode]);

  const handleMainMenu = useCallback(() => {
    setSaveData(SaveManager.load());
    gameHandleRef.current?.scene.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    if (gameHandleRef.current) {
      const next = gameHandleRef.current.scene.toggleMute();
      setMuted(next);
    }
  }, []);

  const handleMobileMove = useCallback((x: number, y: number) => {
    gameHandleRef.current?.scene.setMobileMove(x, y);
  }, []);

  const handleMobileAttack = useCallback(() => {
    gameHandleRef.current?.scene.triggerMobileAttack();
  }, []);

  const handleMobileDash = useCallback(() => {
    gameHandleRef.current?.scene.triggerMobileDash();
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#47aba9]">
      {/* Isolated Phaser Canvas Mount */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Low-occlusion HUD */}
      <HUD
        hud={hud}
        muted={muted}
        onToggleMute={handleToggleMute}
        onPause={handlePause}
      />

      {/* Multitouch Mobile Controls */}
      <MobileControls
        hud={hud}
        swordIconUrl={swordIconUrl}
        onMove={handleMobileMove}
        onAttack={handleMobileAttack}
        onDash={handleMobileDash}
      />

      {/* Title, Controls, Settings, Pause, Upgrade, Victory, and Game Over Modals */}
      <GameModals
        hud={hud}
        saveData={saveData}
        muted={muted}
        onToggleMute={handleToggleMute}
        assetStatuses={assetStatuses}
        onAssetsReloaded={handleAssetsReloaded}
        onStartPlay={handleStartPlay}
        onResume={handleResume}
        onSelectUpgrade={handleSelectUpgrade}
        onContinueEndless={handleContinueEndless}
        onRestart={handleRestart}
        onMainMenu={handleMainMenu}
      />
    </main>
  );
}
