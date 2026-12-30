import React from 'react';
import { AlertCircle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'info' | 'warning';
}

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger'
}: ConfirmDialogProps) {
  const titleId = React.useId();
  const messageId = React.useId();
  const cancelRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [isOpen]);
  if (!isOpen) return null;

  const variants = {
    danger: {
      bg: 'bg-rose-50',
      text: 'text-rose-600',
      button: 'bg-rose-600 hover:bg-rose-700',
      border: 'border-rose-100',
      icon: 'text-rose-600'
    },
    warning: {
      bg: 'bg-amber-50',
      text: 'text-amber-600',
      button: 'bg-amber-600 hover:bg-amber-700',
      border: 'border-amber-100',
      icon: 'text-amber-600'
    },
    info: {
      bg: 'bg-indigo-50',
      text: 'text-indigo-600',
      button: 'bg-indigo-600 hover:bg-indigo-700',
      border: 'border-indigo-100',
      icon: 'text-indigo-600'
    }
  };

  const v = variants[variant];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div
           initial={{ opacity: 0 }}
           animate={{ opacity: 1 }}
           exit={{ opacity: 0 }}
           onClick={onClose}
           className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        />
        <motion.div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={messageId}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              event.preventDefault();
              onClose();
            } else if (event.key === 'Tab') {
              const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
              const first = buttons[0], last = buttons[buttons.length - 1];
              if (event.shiftKey ? event.target === first : event.target === last) {
                event.preventDefault();
                (event.shiftKey ? last : first)?.focus();
              }
            }
          }}
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="relative bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden"
        >
          <div className="p-8 text-center space-y-4">
            <div className={cn("mx-auto w-16 h-16 rounded-3xl flex items-center justify-center mb-6", v.bg)}>
              <AlertCircle className={cn("w-8 h-8", v.icon)} />
            </div>
            
            <h3 id={titleId} className="text-xl font-bold text-slate-900 font-display tracking-tight">{title}</h3>
            <p id={messageId} className="text-sm text-slate-500 leading-relaxed font-medium">
              {message}
            </p>

            <div className="flex flex-col gap-2 pt-4">
              <button type="button"
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className={cn("w-full py-3 text-white rounded-2xl font-bold text-xs uppercase tracking-widest shadow-lg transition-all active:scale-95", v.button)}
              >
                {confirmLabel}
              </button>
              <button type="button" ref={cancelRef}
                onClick={onClose}
                className="w-full py-3 bg-slate-100 text-slate-600 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-slate-200 transition-all"
              >
                {cancelLabel}
              </button>
            </div>
          </div>
          <button type="button" aria-label="Close"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-300 hover:text-slate-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
