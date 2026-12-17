import React, { useEffect, useState } from 'react';
import {
  Castle,
  Flame,
  Heart,
  Maximize2,
  RotateCcw,
  Settings,
  Shield,
  Sword,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react';
import { ResolvedAssetStatus } from '../game/assets/AssetCatalog';
import { HUDState, SaveData, UpgradeOption } from '../game/config';
import { formatTime } from './HUD';
import { SettingsModal } from './SettingsModal';

interface GameModalsProps {
  hud: HUDState;
  saveData: SaveData;
  muted: boolean;
  onToggleMute: () => void;
  assetStatuses: ResolvedAssetStatus[];
  onAssetsReloaded: () => Promise<void>;
  onStartPlay: (endless: boolean) => void;
  onResume: () => void;
  onSelectUpgrade: (id: string) => void;
  onContinueEndless: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

function UpgradeIcon({ iconKey }: { iconKey: string }) {
  const cls = 'w-6 h-6 text-[#f2ca6b]';
  switch (iconKey) {
    case 'sword':
      return <Sword className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    case 'maximize':
      return <Maximize2 className={cls} />;
    case 'wind':
      return <Wind className={cls} />;
    case 'heart':
      return <Heart className="w-6 h-6 text-[#ff6b7a]" />;
    case 'tower':
      return <Castle className="w-6 h-6 text-[#7ccdff]" />;
    default:
      return <Flame className={cls} />;
  }
}

export const GameModals: React.FC<GameModalsProps> = ({
  hud,
  saveData,
  muted,
  onToggleMute,
  assetStatuses,
  onAssetsReloaded,
  onStartPlay,
  onResume,
  onSelectUpgrade,
  onContinueEndless,
  onRestart,
  onMainMenu,
}) => {
  const [showControls, setShowControls] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hud.phase === 'TITLE' && !showControls && !showSettings) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onStartPlay(false);
        }
      } else if (hud.phase === 'UPGRADE') {
        if (e.key === '1' && hud.upgradeChoices[0]) {
          onSelectUpgrade(hud.upgradeChoices[0].id);
        } else if (e.key === '2' && hud.upgradeChoices[1]) {
          onSelectUpgrade(hud.upgradeChoices[1].id);
        } else if (e.key === '3' && hud.upgradeChoices[2]) {
          onSelectUpgrade(hud.upgradeChoices[2].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, hud.upgradeChoices, showControls, showSettings, onStartPlay, onSelectUpgrade]);

  if (showSettings) {
    return (
      <SettingsModal
        muted={muted}
        onToggleMute={onToggleMute}
        statuses={assetStatuses}
        onAssetsReloaded={onAssetsReloaded}
        onClose={() => setShowSettings(false)}
      />
    );
  }

  if (showControls) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
        <div className="w-full max-w-lg bg-[#1d1815] border-2 border-[#a88249] rounded-lg p-6 shadow-2xl text-[#f4e8ce]">
          <h2 className="font-display text-2xl font-bold text-[#f2ca6b] mb-4">
            Controls & Combat Guide
          </h2>

          <div className="space-y-4 text-sm text-[#ddd1bc]">
            <div>
              <h3 className="font-semibold text-[#f4e8ce] mb-1.5">Desktop Controls</h3>
              <ul className="space-y-1">
                <li>Move Red Warrior: WASD or Arrow Keys (8 directions)</li>
                <li>Sword Attack: Spacebar or Left Click (aims toward cursor)</li>
                <li>Dodge Dash: Shift (grants brief invulnerability)</li>
                <li>Pause / Resume: Escape</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-[#f4e8ce] mb-1.5">Mobile Touch Controls</h3>
              <ul className="space-y-1">
                <li>Left Thumb: Virtual Joystick for 360-degree movement</li>
                <li>Right Thumb: Sword Attack Button & Dash Button (multitouch)</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-[#f4e8ce] mb-1.5">Island Survival Tips</h3>
              <p className="text-[#bfb39d]">
                Use the central Black Castle as cover against arrows and flank around both sides.
                In Endless Survival, lethal hits revive you at the castle gate with full upgraded HP and 3s immunity.
              </p>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => setShowControls(false)}
              className="px-6 py-2.5 bg-[#b88635] hover:bg-[#cc9842] text-[#17120e] font-bold rounded border border-[#f2ca6b] cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 1. TITLE SCREEN (No Import Original Art button on Main Menu; Settings holds missing-asset fallback)
  if (hud.phase === 'TITLE') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-between bg-gradient-to-b from-[#0b1722]/60 via-[#0b1722]/20 to-[#0b1722]/80 p-6">
        <div className="w-full max-w-4xl flex items-center justify-end text-xs font-mono-num text-[#e6dac0]">
          {saveData.highestWave > 0 && (
            <span>
              Best Wave {saveData.highestWave} · Best Time {formatTime(saveData.bestSurvivalTime)} · Best Kills {saveData.highestKills}
            </span>
          )}
        </div>

        <div className="flex flex-col items-center text-center max-w-2xl">
          <svg
            width="64"
            height="64"
            viewBox="0 0 64 64"
            className="mb-3 drop-shadow-[0_4px_0_rgba(0,0,0,0.6)]"
            aria-hidden="true"
          >
            <path
              d="M32 4L54 14v18c0 14-9.5 24-22 28C19.5 56 10 46 10 32V14L32 4z"
              fill="#8f292b"
              stroke="#e6b852"
              strokeWidth="3"
            />
            <path d="M32 14v32M23 33h18" stroke="#f5efe0" strokeWidth="4" strokeLinecap="square" />
            <circle cx="32" cy="23" r="3" fill="#e6b852" />
          </svg>

          <h1
            className="font-display text-4xl sm:text-6xl font-extrabold tracking-wider text-[#f8e6ba] drop-shadow-[0_4px_0_rgba(18,14,12,0.95)]"
            style={{ textWrap: 'balance' }}
          >
            ISLAND WATCH
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#e3d8c1] max-w-md">
            Defend the Black Castle keep against goblin raiders, Blue Archers, Blue Lancers, and the Black Warrior.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 w-full">
            <button
              type="button"
              onClick={() => onStartPlay(false)}
              className="w-full sm:w-auto min-w-[165px] px-8 py-3.5 bg-[#c99236] hover:bg-[#dba244] active:translate-y-0.5 text-[#17110c] font-display font-bold text-lg rounded border-2 border-[#fbe094] shadow-[0_4px_0_#5e3f12] transition-all cursor-pointer"
            >
              Play
            </button>
            <button
              type="button"
              onClick={() => onStartPlay(true)}
              className="w-full sm:w-auto px-5 py-3.5 bg-[#1e2d3d]/90 hover:bg-[#293d52] text-[#e5eff7] font-semibold text-sm rounded border-2 border-[#6e8ca8] shadow-[0_4px_0_rgba(0,0,0,0.45)] transition-all cursor-pointer whitespace-nowrap"
            >
              Endless Survival
            </button>
            <button
              type="button"
              onClick={() => setShowControls(true)}
              className="w-full sm:w-auto px-5 py-3.5 bg-[#1e1916]/90 hover:bg-[#2b241f] text-[#e5d9c3] font-semibold text-sm rounded border-2 border-[#755e40] shadow-[0_4px_0_rgba(0,0,0,0.45)] transition-all cursor-pointer whitespace-nowrap"
            >
              Controls
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="w-full sm:w-auto px-5 py-3.5 bg-[#1e1916]/90 hover:bg-[#2b241f] text-[#e5d9c3] font-semibold text-sm rounded border-2 border-[#755e40] shadow-[0_4px_0_rgba(0,0,0,0.45)] transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </div>
        </div>

        <div className="text-xs text-[#d6cab2]/90 text-center">
          WASD / Arrows Move · Space / Click Sword · Shift Dash · Esc Pause
        </div>
      </div>
    );
  }

  // 2. PAUSE SCREEN
  if (hud.phase === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
        <div className="w-full max-w-sm bg-[#1d1815] border-2 border-[#a88249] rounded-lg p-6 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-[#f2ca6b] mb-1">Game Paused</h2>
          <p className="text-xs font-mono-num text-[#cfc3ae] mb-5">
            Wave {hud.wave} · {formatTime(hud.survivalTime)} · {hud.kills} Kills
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 bg-[#c99236] hover:bg-[#dba244] text-[#17110c] font-bold rounded border border-[#fbe094] cursor-pointer"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={() => setShowControls(true)}
              className="w-full py-2.5 bg-[#2a231e] hover:bg-[#382f28] text-[#f4e8ce] font-semibold rounded border border-[#70593c] cursor-pointer"
            >
              Controls
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="w-full py-2.5 bg-[#2a231e] hover:bg-[#382f28] text-[#f4e8ce] font-semibold rounded border border-[#70593c] cursor-pointer"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 bg-[#2a231e] hover:bg-[#382f28] text-[#f4e8ce] font-semibold rounded border border-[#70593c] cursor-pointer"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="w-full py-2.5 bg-[#1b1614] hover:bg-[#2a221f] text-[#cfc3ae] font-semibold rounded border border-[#544432] cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. UPGRADE SELECTION SCREEN
  if (hud.phase === 'UPGRADE') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
        <div className="w-full max-w-3xl bg-[#1a1512] border-2 border-[#b58a47] rounded-lg p-5 sm:p-7 shadow-2xl">
          <div className="text-center mb-5">
            <div className="text-xs font-mono-num text-[#d8b86c] mb-1">
              Wave {hud.wave} Cleared
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#f7da84]">
              Choose Your Blessing
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {hud.upgradeChoices.map((u: UpgradeOption, idx: number) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onSelectUpgrade(u.id)}
                className="group text-left bg-[#261f1b] hover:bg-[#312822] border-2 border-[#755c3c] hover:border-[#f2ca6b] rounded-md p-4 flex flex-col justify-between transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-11 h-11 rounded bg-[#181310] border border-[#5e4a32] flex items-center justify-center">
                      <UpgradeIcon iconKey={u.iconKey} />
                    </div>
                    <span className="text-xs font-mono-num text-[#a89b87]">Key {idx + 1}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#f5e8cc] group-hover:text-[#ffd978]">
                    {u.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#cbbda4] leading-relaxed">
                    {u.description}
                  </p>
                </div>
                {u.badgeText && (
                  <div className="mt-4 pt-2.5 border-t border-[#423528] text-xs font-mono-num font-bold text-[#f2ca6b]">
                    {u.badgeText}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 4. VICTORY / GAME OVER SCREEN
  if (hud.phase === 'VICTORY' || hud.phase === 'GAME_OVER') {
    const isVictory = hud.phase === 'VICTORY';
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
        <div
          className={`w-full max-w-md bg-[#1b1613] border-2 ${
            isVictory ? 'border-[#e6b852]' : 'border-[#a84444]'
          } rounded-lg p-6 text-center shadow-2xl`}
        >
          <div className="flex justify-center mb-3">
            {isVictory ? (
              <Trophy className="w-12 h-12 text-[#f2ca6b]" />
            ) : (
              <Shield className="w-12 h-12 text-[#e05858]" />
            )}
          </div>

          <h2
            className={`font-display text-3xl font-bold ${
              isVictory ? 'text-[#f7da84]' : 'text-[#ff7878]'
            }`}
          >
            {isVictory ? 'Island Defended!' : 'The Watch Has Fallen'}
          </h2>
          <p className="mt-1.5 text-sm text-[#cfc3ae]">
            {isVictory
              ? 'Captain Vorn, the Black Warrior, has fallen. Peace returns to the shore.'
              : `You fell on Wave ${hud.wave}. Ready the steel for another stand.`}
          </p>

          <div className="my-5 bg-[#13100e] border border-[#4a3c2c] rounded-md p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#b5a894]">Wave Reached</span>
              <span className="font-mono-num font-bold text-[#f4e8ce]">
                {hud.wave} {hud.isNewRecord.wave ? '· New Best' : ''}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#b5a894]">Survival Time</span>
              <span className="font-mono-num font-bold text-[#f4e8ce]">
                {formatTime(hud.survivalTime)} {hud.isNewRecord.time ? '· New Best' : ''}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#b5a894]">Enemies Slain</span>
              <span className="font-mono-num font-bold text-[#f4e8ce]">
                {hud.kills} {hud.isNewRecord.kills ? '· New Best' : ''}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {isVictory && (
              <button
                type="button"
                onClick={onContinueEndless}
                className="w-full py-3 bg-[#265c8a] hover:bg-[#3171a8] text-[#eef7ff] font-bold rounded border border-[#7ac4ff] cursor-pointer"
              >
                Continue Endless Survival
              </button>
            )}
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-3 bg-[#c99236] hover:bg-[#dba244] text-[#17110c] font-bold rounded border border-[#fbe094] flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="w-full py-2.5 bg-[#2a231e] hover:bg-[#382f28] text-[#e3d7c1] font-semibold rounded border border-[#6e573b] cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
