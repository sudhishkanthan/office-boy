import React, { useState } from 'react';
import { Sparkles, MessageSquare, Database, ShieldAlert, ArrowRight, ArrowLeft, Check, X } from 'lucide-react';
import { User } from '../../types/task';

interface WelcomeOnboardingProps {
  user: User;
  onClose: () => void;
}

export default function WelcomeOnboarding({ user, onClose }: WelcomeOnboardingProps) {
  const [currentSlide, setCurrentSlide] = useState(0);

  const slides = [
    {
      title: "Welcome to Office Boy",
      subtitle: "Your secure workplace command center",
      description: "Office Boy is designed to streamline your daily tasks, manage secure documents, keep your ledger transactions clean, and connect your team in real time.",
      icon: <Sparkles className="w-12 h-12 text-[#ffd133]" />,
      bgGradient: "from-blue-600/20 to-indigo-600/20"
    },
    {
      title: "Smart Task Channels",
      subtitle: "Collaborate and communicate in context",
      description: "Keep track of all assignments, update task status reports in real time, and chat directly in task-specific channels. No more scattered information.",
      icon: <MessageSquare className="w-12 h-12 text-[#ffd133]" />,
      bgGradient: "from-amber-600/20 to-orange-600/20"
    },
    {
      title: "Vault & Ledger Logs",
      subtitle: "Secure document storage and clear ledger tracking",
      description: "Securely view corporate files, upload business documents, and track company ledger transactions with transparent financial logs.",
      icon: <Database className="w-12 h-12 text-[#ffd133]" />,
      bgGradient: "from-emerald-600/20 to-teal-600/20"
    },
    {
      title: "Access PIN Protection",
      subtitle: "Quick and secure console unlock",
      description: `Welcome ${user.name}! Set up a local 4-digit security PIN on your first login. On subsequent launches, simply enter your PIN to instantly unlock your workspace.`,
      icon: <ShieldAlert className="w-12 h-12 text-[#ffd133]" />,
      bgGradient: "from-violet-600/20 to-purple-600/20"
    }
  ];

  const handleNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentSlide > 0) {
      setCurrentSlide(currentSlide - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in text-white font-sans">
      <div className="relative bg-slate-900/90 border border-white/10 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col justify-between min-h-[480px] p-8 space-y-8">
        
        {/* Close Button / Skip */}
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
          title="Skip Onboarding"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Slide Content */}
        <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 animate-in zoom-in duration-200">
          {/* Animated Blob Background for Icon */}
          <div className={`relative w-24 h-24 rounded-3xl bg-gradient-to-tr ${slides[currentSlide].bgGradient} border border-white/10 flex items-center justify-center shadow-inner`}>
            <div className="absolute inset-0 rounded-3xl bg-white/5 blur-md" />
            <div className="relative">
              {slides[currentSlide].icon}
            </div>
          </div>

          <div className="space-y-2 max-w-sm">
            <h2 className="text-xl font-extrabold tracking-tight text-white font-display">
              {slides[currentSlide].title}
            </h2>
            <p className="text-xs font-bold text-[#ffd133] uppercase tracking-wider">
              {slides[currentSlide].subtitle}
            </p>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
              {slides[currentSlide].description}
            </p>
          </div>
        </div>

        {/* Bottom controls */}
        <div className="flex items-center justify-between pt-4 border-t border-white/5">
          {/* Dots Indicator */}
          <div className="flex gap-2">
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentSlide(index)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  currentSlide === index ? 'w-6 bg-[#ffd133]' : 'w-1.5 bg-slate-700 hover:bg-slate-600'
                }`}
              />
            ))}
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center gap-3">
            {currentSlide > 0 && (
              <button
                type="button"
                onClick={handlePrev}
                className="py-2.5 px-4 bg-white/5 hover:bg-white/10 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="py-2.5 px-5 bg-[#215893] hover:bg-[#1b4b80] text-white rounded-xl text-xs font-extrabold tracking-wider uppercase transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-md shadow-[#215893]/15"
            >
              {currentSlide === slides.length - 1 ? (
                <>
                  <span>Get Started</span>
                  <Check className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
