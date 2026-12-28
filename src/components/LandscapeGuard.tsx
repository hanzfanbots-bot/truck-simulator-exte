import { Maximize2, RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';

interface LandscapeGuardProps {
  onRequestLandscape: () => void;
}

export function LandscapeGuard({ onRequestLandscape }: LandscapeGuardProps) {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth;
      const smallOrTouch =
        window.innerWidth < 920 ||
        window.matchMedia?.('(pointer: coarse)').matches === true;
      setIsPortraitMobile(portrait && smallOrTouch);
      if (!portrait) {
        setDismissed(false);
      }
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!isPortraitMobile || dismissed) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0e14] p-6 text-center">
      <div className="max-w-sm w-full space-y-5 rounded-xl border border-white/12 bg-[#111722] p-6 shadow-2xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-400">
          <RotateCw className="h-8 w-8 animate-spin" style={{ animationDuration: '4s' }} />
        </div>
        <div className="space-y-1.5">
          <h2
            className="text-xl font-bold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Putar HP ke Landscape
          </h2>
          <p className="text-xs leading-relaxed text-slate-300">
            Truck Simulator 3D dikunci dalam tampilan horizontal agar setir, kaca kabin, dan HUD tampil penuh.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRequestLandscape}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <Maximize2 className="h-4 w-4" />
            <span>Masuk Landscape</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="min-h-[40px] w-full rounded-lg border border-white/10 bg-slate-900/70 px-4 py-2 text-xs text-slate-300 hover:text-white transition-colors"
          >
            Tetap Lanjut Sementara
          </button>
        </div>
      </div>
    </div>
  );
}
