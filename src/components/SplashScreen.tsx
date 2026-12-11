import { useEffect, useState } from 'react';
import { ThemeMode } from '../types/editor';

interface SplashScreenProps {
  theme: ThemeMode;
  onComplete: () => void;
}

const SPLASH_DURATION_MS = 3000;

export function SplashScreen({ theme, onComplete }: SplashScreenProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / SPLASH_DURATION_MS) * 100);
      setProgress(pct);
      if (elapsed < SPLASH_DURATION_MS) {
        rafId = requestAnimationFrame(tick);
      } else {
        onComplete();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center ${
        theme === 'dark'
          ? 'bg-[#12151A] text-slate-100'
          : 'bg-[#E9EDF4] text-[#1E1E1E]'
      }`}
    >
      <div
        className={`w-full max-w-[480px] mx-4 border shadow-lg px-8 py-9 ${
          theme === 'dark'
            ? 'bg-[#1E2229] border-[#343B46]'
            : 'bg-white border-[#C8CED8]'
        }`}
      >
        {/* Classic Paint-inspired accent top rule */}
        <div
          className={`h-1.5 w-full mb-7 ${
            theme === 'dark' ? 'bg-[#D97706]' : 'bg-[#FFB900]'
          }`}
        />

        {/* Exact vertical row order: 1. Software Name, 2. Creator Name, 3. Progress Bar */}
        <div className="flex flex-col items-center text-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-balance">
            Advanced Pixel Resolution Calculator
          </h1>

          <p
            className={`text-sm font-medium ${
              theme === 'dark' ? 'text-slate-300' : 'text-[#4B5563]'
            }`}
          >
            Kasra Eskandari
          </p>

          <div className="w-full mt-4">
            <div
              className={`w-full h-3 border overflow-hidden ${
                theme === 'dark'
                  ? 'bg-[#14181E] border-[#343B46]'
                  : 'bg-[#EEF1F5] border-[#C5CBD3]'
              }`}
              role="progressbar"
              aria-valuenow={Math.round(progress)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full transition-none ${
                  theme === 'dark' ? 'bg-[#3B82F6]' : 'bg-[#1979CA]'
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs font-mono-tabular opacity-75">
              <span>Loading workspace</span>
              <span>{Math.round(progress)}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
