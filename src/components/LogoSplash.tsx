import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../shared/types';
import { BrandLogo } from './BrandLogo';

interface LogoSplashProps {
  lang?: Language;
  onComplete: () => void;
}

export const LogoSplash: React.FC<LogoSplashProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<'gif' | 'logo' | 'fadeOut'>('gif');
  const [gifFailed, setGifFailed] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    // GIF exact duration is 3200ms -> reveal crisp PNG logo right as animation completes
    const logoTimer = setTimeout(() => setPhase('logo'), 3100);
    const fadeTimer = setTimeout(() => setPhase('fadeOut'), 4900);
    const doneTimer = setTimeout(() => onCompleteRef.current(), 5400);

    return () => {
      clearTimeout(logoTimer);
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 w-screen h-dvh bg-white flex items-center justify-center overflow-hidden transition-opacity duration-500 ${
        phase === 'fadeOut' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Phase 1: Full-viewport animated GIF */}
      <div
        className={`absolute inset-0 flex items-center justify-center p-2 sm:p-6 transition-opacity duration-500 ${
          phase === 'gif' && !gifFailed ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {!gifFailed && (
          <img
            src="/assets/aistudio/NutriMix_Logo_Reveal_Storyboard_4b9bcd21.gif"
            alt="NutriMix animated logo reveal"
            referrerPolicy="no-referrer"
            onError={() => {
              setGifFailed(true);
              setPhase('logo');
            }}
            className="w-full h-full object-contain"
          />
        )}
      </div>

      {/* Phase 2: Full-viewport NutriMix PNG logo shown at the end of the animation */}
      <div
        className={`absolute inset-0 flex items-center justify-center p-4 sm:p-10 transition-all duration-500 ${
          phase === 'logo' || gifFailed
            ? 'opacity-100 scale-100'
            : 'opacity-0 scale-95 pointer-events-none'
        }`}
      >
        <BrandLogo className="w-[92vw] h-[75dvh] max-w-3xl object-contain" />
      </div>
    </div>
  );
};
