import React, { useState, useEffect } from 'react';

export interface MobileSplashScreenProps {
  isDataLoaded?: boolean;
  onComplete?: () => void;
  minDurationMs?: number;
  maxDurationMs?: number;
}

export const MobileSplashScreen: React.FC<MobileSplashScreenProps> = ({
  isDataLoaded = true,
  onComplete,
  minDurationMs = 800,
  maxDurationMs = 2500
}) => {
  const [progress, setProgress] = useState(0);
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);

  // Minimum display timer
  useEffect(() => {
    const timer = setTimeout(() => {
      setMinTimeElapsed(true);
    }, minDurationMs);
    return () => clearTimeout(timer);
  }, [minDurationMs]);

  // Simulated smooth boot progress
  useEffect(() => {
    const intervalTime = 30;
    const totalSteps = 40;
    let currentStep = 0;

    const timer = setInterval(() => {
      currentStep++;
      const targetProgress = Math.min(95, Math.round((currentStep / totalSteps) * 100));
      setProgress(targetProgress);

      if (currentStep >= totalSteps) {
        clearInterval(timer);
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, []);

  // Completion trigger once data loaded and min time elapsed
  useEffect(() => {
    if (minTimeElapsed && isDataLoaded && progress >= 80) {
      setProgress(100);
      const exitTimer = setTimeout(() => {
        setIsFadingOut(true);
        const completeTimer = setTimeout(() => {
          if (onComplete) onComplete();
        }, 300);
        return () => clearTimeout(completeTimer);
      }, 200);
      return () => clearTimeout(exitTimer);
    }
  }, [minTimeElapsed, isDataLoaded, progress, onComplete]);

  // Safety exit timer so app never hangs indefinitely
  useEffect(() => {
    const safetyTimer = setTimeout(() => {
      setIsFadingOut(true);
      setTimeout(() => {
        if (onComplete) onComplete();
      }, 300);
    }, maxDurationMs);
    return () => clearTimeout(safetyTimer);
  }, [maxDurationMs, onComplete]);

  const getStatusText = () => {
    if (progress < 40) return 'Connecting Companion...';
    if (progress < 80) return 'Syncing Database...';
    if (!isDataLoaded) return 'Loading Records...';
    return 'Ready';
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between select-none overflow-hidden transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        backgroundColor: '#235a94',
        fontFamily: "'Product Sans', 'Google Sans', 'Plus Jakarta Sans', system-ui, sans-serif"
      }}
    >
      {/* Full-bleed splash image - covers full screen seamlessly */}
      <img
        src="./new-sp-m1.png"
        alt="Office Boy Companion"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
      />

      {/* Top spacer */}
      <div className="relative z-10 flex-1" />

      {/* Modern Mobile Bottom Loading Bar & Status */}
      <div className="relative z-10 w-full max-w-xs px-6 pb-12 flex flex-col items-center gap-3">
        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden shadow-inner">
          <div
            className="h-full bg-[#ffd133] rounded-full transition-all duration-300 ease-out shadow-sm shadow-[#ffd133]/50"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Status text & percentage */}
        <div className="w-full flex items-center justify-between text-[11px] font-bold text-white/80 uppercase tracking-wider px-1">
          <span className="flex items-center gap-1.5 text-white/90">
            <span className="w-1.5 h-1.5 bg-[#ffd133] rounded-full animate-ping" />
            {getStatusText()}
          </span>
          <span className="font-mono text-white/70">{Math.round(progress)}%</span>
        </div>
      </div>
    </div>
  );
};

export default MobileSplashScreen;
