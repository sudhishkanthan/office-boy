import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Slide {
  icon: string;
  title: string;
  subtitle: string;
  description: string;
  color: string;
}

interface WelcomeCarouselProps {
  slides: Slide[];
}

export default function WelcomeCarousel({ slides }: WelcomeCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const goToSlide = useCallback((index: number) => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setActiveIndex(index);
      setIsTransitioning(false);
    }, 200);
  }, [isTransitioning]);

  const goNext = useCallback(() => {
    goToSlide((activeIndex + 1) % slides.length);
  }, [activeIndex, slides.length, goToSlide]);

  const goPrev = useCallback(() => {
    goToSlide((activeIndex - 1 + slides.length) % slides.length);
  }, [activeIndex, slides.length, goToSlide]);

  // Auto-advance slides every 4 seconds
  useEffect(() => {
    const timer = setInterval(goNext, 4000);
    return () => clearInterval(timer);
  }, [goNext]);

  const slide = slides[activeIndex];

  return (
    <div className="hidden lg:flex w-[55%] xl:w-[50%] flex-col relative overflow-hidden select-none">
      {/* Animated gradient background */}
      <div
        className={`absolute inset-0 bg-gradient-to-br ${slide.color} transition-all duration-700`}
        style={{ willChange: 'background' }}
      />

      {/* Decorative animated blobs */}
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/5 blur-3xl animate-pulse" style={{ animationDuration: '4s' }} />
      <div className="absolute -bottom-32 -right-16 w-80 h-80 rounded-full bg-[#ffd133]/10 blur-3xl animate-pulse" style={{ animationDuration: '6s', animationDelay: '1s' }} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-white/3 blur-2xl animate-spin" style={{ animationDuration: '20s' }} />

      {/* Decorative grid pattern */}
      <div
        className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`,
          backgroundSize: '40px 40px'
        }}
      />

      {/* App logo watermark (top-left) */}
      <div className="absolute top-8 left-8 flex items-center gap-3 z-10">
        <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center border border-white/20 shadow-lg">
          <img src="./logo.png" alt="Office Boy" className="w-6 h-6 object-contain filter brightness-0 invert" />
        </div>
        <div>
          <p className="text-white font-extrabold text-sm tracking-tight leading-none">Office Boy</p>
          <p className="text-white/50 text-[9px] font-bold uppercase tracking-widest mt-0.5">Admin Console</p>
        </div>
      </div>

      {/* Center content */}
      <div className="flex-1 flex flex-col items-center justify-center px-12 py-16 z-10">
        <div
          className="text-center space-y-6 transition-all duration-300"
          style={{ opacity: isTransitioning ? 0 : 1, transform: isTransitioning ? 'translateY(12px)' : 'translateY(0)' }}
        >
          {/* Emoji Icon */}
          <div className="text-6xl mb-2 drop-shadow-lg" role="img" aria-label={slide.title}>
            {slide.icon}
          </div>

          {/* Title & Subtitle */}
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight drop-shadow-sm">
              {slide.title}
            </h1>
            <p className="text-white/70 text-sm font-semibold uppercase tracking-widest">
              {slide.subtitle}
            </p>
          </div>

          {/* Description */}
          <p className="text-white/80 text-base leading-relaxed max-w-xs mx-auto font-medium">
            {slide.description}
          </p>

          {/* Yellow accent pill */}
          <div className="inline-flex items-center gap-2 bg-[#ffd133]/20 border border-[#ffd133]/30 rounded-full px-4 py-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ffd133] animate-pulse" />
            <span className="text-[#ffd133] text-xs font-bold uppercase tracking-widest">
              {slide.subtitle.split(' ').slice(0, 2).join(' ')}
            </span>
          </div>
        </div>
      </div>

      {/* Slide navigation */}
      <div className="z-10 flex items-center justify-between px-8 pb-10">
        {/* Prev button */}
        <button
          type="button"
          onClick={goPrev}
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white transition-all active:scale-90 cursor-pointer"
          aria-label="Previous slide"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {/* Dot indicators */}
        <div className="flex items-center gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goToSlide(i)}
              className={`rounded-full transition-all duration-300 cursor-pointer ${
                i === activeIndex
                  ? 'w-6 h-2.5 bg-[#ffd133]'
                  : 'w-2.5 h-2.5 bg-white/30 hover:bg-white/50'
              }`}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>

        {/* Next button */}
        <button
          type="button"
          onClick={goNext}
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white transition-all active:scale-90 cursor-pointer"
          aria-label="Next slide"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom tagline */}
      <div className="z-10 text-center pb-6">
        <p className="text-white/40 text-[10px] font-bold uppercase tracking-widest">
          Powered by FinGlow · OBSS Suite
        </p>
      </div>
    </div>
  );
}
