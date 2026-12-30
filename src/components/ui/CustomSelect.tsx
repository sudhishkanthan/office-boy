import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface CustomSelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  disabled?: boolean;
  className?: string;
  optionsClassName?: string;
  placeholder?: string;
  size?: 'sm' | 'md';
  direction?: 'auto' | 'down' | 'up';
}

export default function CustomSelect({
  value,
  onChange,
  options,
  disabled = false,
  className = '',
  optionsClassName = '',
  placeholder = 'Select...',
  size = 'md',
  direction = 'auto'
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen && dropdownRef.current) {
      if (direction === 'up') {
        setOpenUpwards(true);
      } else if (direction === 'down') {
        setOpenUpwards(false);
      } else {
        const rect = dropdownRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        // If space below is limited (< 220px) and there's more space above, open upwards
        if (spaceBelow < 220 && rect.top > spaceBelow) {
          setOpenUpwards(true);
        } else {
          setOpenUpwards(false);
        }
      }
    }
    setIsOpen(!isOpen);
  };

  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className="relative inline-block w-full text-left" ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={cn(
          "w-full flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl font-semibold transition-all text-left outline-none select-none",
          size === 'sm' ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2.5 text-sm",
          disabled ? "bg-slate-100 text-slate-400 cursor-not-allowed border-slate-100" : "hover:bg-slate-100/50 text-slate-800 cursor-pointer focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893]",
          className
        )}
      >
        <span className="truncate flex items-center gap-1.5">
          {selectedOption?.icon}
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ml-1.5", isOpen ? "rotate-180" : "")} />
      </button>

      {isOpen && (
        <div 
          className={cn(
            "absolute z-50 w-full bg-white border border-slate-200 rounded-xl shadow-xl p-1.5 space-y-0.5 max-h-60 overflow-y-auto min-w-[150px]",
            openUpwards 
              ? "bottom-full mb-1.5 animate-in fade-in slide-in-from-bottom-1 duration-100" 
              : "top-full mt-1.5 animate-in fade-in slide-in-from-top-1 duration-100",
            optionsClassName
          )}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs font-semibold transition-all select-none",
                  isSelected ? "text-[#215893] bg-[#215893]/5 font-bold" : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                )}
              >
                <span className="truncate flex items-center gap-1.5">
                  {opt.icon}
                  {opt.label}
                </span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#215893] shrink-0 ml-1" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
