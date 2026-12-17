import React, { useEffect, useRef, useState } from 'react';
import { Sword, Wind } from 'lucide-react';
import { HUDState } from '../game/config';

interface MobileControlsProps {
  hud: HUDState;
  swordIconUrl: string | null;
  onMove: (x: number, y: number) => void;
  onAttack: () => void;
  onDash: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  swordIconUrl,
  onMove,
  onAttack,
  onDash,
}) => {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch =
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia('(pointer: coarse)').matches;
      setIsTouchDevice(hasTouch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  if (!isTouchDevice || hud.phase !== 'PLAYING') {
    return null;
  }

  const maxRadius = 42;

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyCenter.current.x;
    const dy = clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    setKnobOffset({ x: kx, y: ky });

    if (dist < 6) {
      onMove(0, 0);
    } else {
      onMove(kx / maxRadius, ky / maxRadius);
    }
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = joyBaseRef.current?.getBoundingClientRect();
    if (rect) {
      joyCenter.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    } else {
      joyCenter.current = { x: e.clientX, y: e.clientY };
    }
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const dashReady = hud.dashCooldownRatio <= 0.02;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-end justify-between p-4 sm:p-6">
      {/* Bottom-Left: Virtual Joystick */}
      <div
        ref={joyBaseRef}
        onPointerDown={handleJoyPointerDown}
        onPointerMove={handleJoyPointerMove}
        onPointerUp={handleJoyPointerUp}
        onPointerCancel={handleJoyPointerUp}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-[#1b1715]/55 border-2 border-[#a88654]/70 flex items-center justify-center touch-none"
        aria-label="Movement Joystick"
      >
        <div
          className="w-12 h-12 rounded-full bg-[#d4a346]/85 border-2 border-[#f7e3a1] shadow-md"
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>

      {/* Bottom-Right: Dash + Original Attack Button PNG */}
      <div className="pointer-events-auto flex items-end gap-3 touch-none">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onDash();
          }}
          className={`w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center transition-transform active:scale-95 ${
            dashReady
              ? 'bg-[#214563]/85 border-[#70c4f5] text-[#e6f6ff]'
              : 'bg-[#1b1715]/70 border-[#595048] text-[#8d8278]'
          }`}
          aria-label="Dash"
        >
          <Wind className="w-6 h-6" />
          <span className="text-[10px] font-bold uppercase tracking-wider mt-0.5">Dash</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onAttack();
          }}
          className="w-22 h-22 rounded-full bg-[#0c0c0c]/85 active:scale-95 border-2 border-[#f2ca6b] flex items-center justify-center shadow-[0_4px_0_rgba(0,0,0,0.55)] transition-transform overflow-hidden p-1"
          aria-label="Sword Attack"
        >
          {swordIconUrl ? (
            <img
              src={swordIconUrl}
              alt="Sword Attack"
              className="w-full h-full object-contain pointer-events-none"
              style={{ imageRendering: 'pixelated' }}
            />
          ) : (
            <Sword className="w-9 h-9 text-[#fff3d6]" />
          )}
        </button>
      </div>
    </div>
  );
};
