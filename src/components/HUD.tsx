import React from 'react';
import { Pause, Volume2, VolumeX, ShieldAlert } from 'lucide-react';
import { HUDState } from '../game/config';

interface HUDProps {
  hud: HUDState;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function PixelHeart({ filled }: { filled: boolean }) {
  return (
    <svg
      width="22"
      height="20"
      viewBox="0 0 11 10"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      <path
        d="M2 0h2v1h1v1h1V1h1V0h2v1h1v1h1v3h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V2h1V1h1V0z"
        fill="#191318"
      />
      {filled ? (
        <>
          <path
            d="M2 1h2v1h1v1h1V2h1V1h2v1h1v3H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1V2h1V1z"
            fill="#dc3545"
          />
          <rect x="2" y="2" width="2" height="1" fill="#ff8f99" />
        </>
      ) : (
        <path
          d="M2 1h2v1h1v1h1V2h1V1h2v1h1v3H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1V2h1V1z"
          fill="#352d36"
        />
      )}
    </svg>
  );
}

export const HUD: React.FC<HUDProps> = ({ hud, muted, onToggleMute, onPause }) => {
  if (hud.phase === 'TITLE') return null;

  const hearts = Array.from({ length: hud.maxHp }, (_, idx) => idx < hud.hp);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Hearts + Cooldown Indicators */}
        <div className="flex flex-col gap-1.5 bg-[#1b1715]/88 border-2 border-[#70593c] rounded-md px-3 py-2 shadow-[0_3px_0_rgba(0,0,0,0.5)]">
          <div className="flex items-center gap-1 flex-wrap max-w-[210px]">
            {hearts.map((filled, i) => (
              <PixelHeart key={i} filled={filled} />
            ))}
            <span className="ml-1.5 text-xs font-mono-num font-bold text-[#f4e8ce]">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-mono-num text-[#d7ccb8]">
            <div className="flex items-center gap-1.5">
              <span>Sword</span>
              <div className="w-12 h-2 bg-[#2d2623] border border-[#544432] rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#e8b948] transition-transform duration-75 origin-left"
                  style={{ transform: `scaleX(${1 - hud.attackCooldownRatio})` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span>Dash</span>
              <div className="w-12 h-2 bg-[#2d2623] border border-[#544432] rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#5ec2f2] transition-transform duration-75 origin-left"
                  style={{ transform: `scaleX(${1 - hud.dashCooldownRatio})` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Top-Center: Wave & Remaining Enemies */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="bg-[#1b1715]/88 border-2 border-[#70593c] rounded-md px-3.5 py-1.5 text-center shadow-[0_3px_0_rgba(0,0,0,0.5)]">
            <div className="font-display text-xs sm:text-sm font-bold tracking-wide text-[#f2ca6b] whitespace-nowrap">
              {hud.endlessMode
                ? `Wave ${hud.wave} · Endless`
                : `Wave ${hud.wave} / ${hud.totalStoryWaves}`}
            </div>
            <div className="text-[11px] font-mono-num text-[#cfc3ae] whitespace-nowrap">
              Foes Left: {hud.enemiesRemaining}
              {hud.towerActive ? ` · Tower Lv.${hud.towerLevel}` : ''}
            </div>
          </div>

          {/* Boss Health Bar */}
          {hud.boss.active && (
            <div className="w-[220px] sm:w-[320px] bg-[#1b1715]/92 border-2 border-[#9e3333] rounded-md px-3 py-1.5 shadow-[0_4px_0_rgba(0,0,0,0.6)]">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#ffcfc9] mb-1">
                <span className="flex items-center gap-1 truncate">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#ff5959] shrink-0" />
                  <span className="truncate">{hud.boss.name}</span>
                </span>
                <span className="font-mono-num shrink-0 ml-2">
                  {hud.boss.phase === 2 ? 'Phase 2 · ' : ''}
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="w-full h-2.5 bg-[#2e1b1d] border border-[#5c2529] rounded-xs overflow-hidden">
                <div
                  className={`h-full transition-transform duration-100 origin-left ${
                    hud.boss.phase === 2 ? 'bg-[#ff3838]' : 'bg-[#d94141]'
                  }`}
                  style={{
                    transform: `scaleX(${Math.max(0, hud.boss.hp / hud.boss.maxHp)})`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Timer, Kills, Mute, Pause */}
        <div className="flex items-start gap-2">
          <div className="hidden sm:flex flex-col items-end bg-[#1b1715]/88 border-2 border-[#70593c] rounded-md px-3 py-1.5 shadow-[0_3px_0_rgba(0,0,0,0.5)]">
            <div className="text-xs font-mono-num font-bold text-[#f4e8ce] whitespace-nowrap">
              Time {formatTime(hud.survivalTime)}
            </div>
            <div className="text-[11px] font-mono-num text-[#d8b86c] whitespace-nowrap">
              Kills {hud.kills}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
              className="w-11 h-11 flex items-center justify-center bg-[#1b1715]/90 hover:bg-[#2a231f] border-2 border-[#70593c] rounded-md text-[#f4e8ce] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            {hud.phase === 'PLAYING' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                aria-label="Pause Game"
                className="w-11 h-11 flex items-center justify-center bg-[#1b1715]/90 hover:bg-[#2a231f] border-2 border-[#70593c] rounded-md text-[#f4e8ce] transition-colors cursor-pointer"
              >
                <Pause className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Compact mobile timer/kills strip on narrow screens */}
      <div className="sm:hidden self-end mt-1 bg-[#1b1715]/85 border border-[#70593c] rounded px-2 py-0.5 text-[11px] font-mono-num text-[#f4e8ce]">
        {formatTime(hud.survivalTime)} · {hud.kills} Kills
      </div>

      {/* Wave Announcement Banner */}
      {hud.waveBanner && hud.phase === 'PLAYING' && (
        <div className="self-center my-auto pb-28">
          <div className="bg-[#181311]/92 border-2 border-[#d4a346] rounded-md px-6 py-2.5 text-center shadow-[0_6px_0_rgba(0,0,0,0.55)]">
            <div className="font-display text-lg sm:text-2xl font-bold text-[#f7d87c] tracking-wide">
              {hud.waveBanner}
            </div>
          </div>
        </div>
      )}

      <div />
    </div>
  );
};
