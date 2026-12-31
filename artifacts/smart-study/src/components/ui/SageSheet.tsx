import { useEffect, useId, useRef, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface SageSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}

export default function SageSheet({ open, onClose, title, description, children }: SageSheetProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="sage-ui fixed inset-0 z-[60] flex items-end justify-center bg-sage-canvas/70 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && onClose()}
          data-nav-ignore-scroll
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ y: 32, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex max-h-[80dvh] w-full max-w-[430px] flex-col rounded-t-3xl border border-b-0 border-sage-border bg-sage-surface"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
          >
            <div className="flex justify-center pt-3" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-sage-border" />
            </div>
            <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-3">
              <div className="flex min-w-0 flex-col">
                <h2 id={titleId} className="text-base font-semibold text-sage-primary">
                  {title}
                </h2>
                {description && <p className="text-sm text-sage-secondary">{description}</p>}
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full border border-sage-border bg-sage-elevated text-sage-secondary transition-colors duration-150 hover:text-sage-primary focus-visible:outline-2 focus-visible:outline-sage-cyan"
              >
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 overflow-y-auto px-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
