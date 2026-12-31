import { useEffect, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { Home, BookOpen, GraduationCap, MessageCircle, User, ChevronUp, LayoutGrid } from 'lucide-react';
import { useAppStore, Page } from '../../store/useAppStore';
import { useNavUIStore } from '../../store/useNavUIStore';
import { useT, type TranslationKey } from '../../lib/i18n';

const TABS: { id: Page; icon: typeof Home; labelKey: TranslationKey }[] = [
  { id: 'home',       icon: Home,          labelKey: 'nav.home' },
  { id: 'flashcards', icon: BookOpen,      labelKey: 'nav.flashcards' },
  { id: 'exams',      icon: GraduationCap, labelKey: 'nav.exams' },
  { id: 'chat',       icon: MessageCircle, labelKey: 'nav.chat' },
  { id: 'profile',    icon: User,          labelKey: 'nav.profile' },
];

const SCROLL_DECISION_PX = 14;
const MIN_OFFSET_TO_COLLAPSE = 24;
const PAGE_SETTLE_MS = 450;
const EASE = [0.22, 1, 0.36, 1] as const;

function isTabActive(tabId: Page, currentPage: Page) {
  return currentPage === tabId ||
    (tabId === 'exams' && ['exam-solver', 'exam-results'].includes(currentPage));
}

export default function BottomNav() {
  const { currentPage, setPage } = useAppStore();
  const collapsed = useNavUIStore((s) => s.collapsed);
  const setCollapsed = useNavUIStore((s) => s.setCollapsed);
  const settleUntil = useRef(0);
  const pillRef = useRef<HTMLButtonElement>(null);
  const tabsRef = useRef<HTMLUListElement>(null);
  const restoreFocus = useRef(false);
  const { t } = useT();

  // A page change always reveals the nav; it must never collapse just because a tab was chosen.
  useEffect(() => {
    setCollapsed(false);
    settleUntil.current = Date.now() + PAGE_SETTLE_MS;
  }, [currentPage, setCollapsed]);

  useEffect(() => {
    const anchors = new WeakMap<Element, number>();
    const onScroll = (e: Event) => {
      const el = e.target === document ? document.scrollingElement : e.target;
      if (!(el instanceof Element) || el.closest('[data-nav-ignore-scroll]')) return;
      const top = el.scrollTop;
      const anchor = anchors.get(el);
      if (anchor === undefined || Date.now() < settleUntil.current) {
        anchors.set(el, top);
        return;
      }
      if (top - anchor > SCROLL_DECISION_PX) {
        if (top > MIN_OFFSET_TO_COLLAPSE) setCollapsed(true);
        anchors.set(el, top);
      } else if (anchor - top > SCROLL_DECISION_PX) {
        setCollapsed(false);
        anchors.set(el, top);
      }
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', onScroll, { capture: true });
  }, [setCollapsed]);

  useEffect(() => {
    if (!restoreFocus.current) return;
    restoreFocus.current = false;
    if (!collapsed) tabsRef.current?.querySelector<HTMLButtonElement>('[aria-current="page"], button')?.focus();
  }, [collapsed]);

  if (currentPage === 'splash') return null;

  const activeTab = TABS.find((t) => isTabActive(t.id, currentPage));
  const PillIcon = activeTab?.icon ?? LayoutGrid;

  const expand = () => {
    restoreFocus.current = document.activeElement === pillRef.current;
    setCollapsed(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <nav
        aria-label="التنقل الرئيسي"
        className="sage-ui pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
      >
        <div className="flex h-16 w-full max-w-[430px] items-end justify-center px-3">
          <AnimatePresence mode="popLayout" initial={false}>
            {collapsed ? (
              <motion.button
                key="pill"
                ref={pillRef}
                type="button"
                onClick={expand}
                aria-expanded={false}
                aria-controls="sage-nav-tabs"
                aria-label={`${activeTab?.label ?? ''} — إظهار شريط التنقل`}
                initial={{ opacity: 0, y: 12, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.92 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="pointer-events-auto flex h-11 items-center gap-2 rounded-full border border-sage-border bg-sage-surface/95 px-4 text-sm font-medium text-sage-primary shadow-lg shadow-black/30 backdrop-blur-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-cyan"
              >
                <PillIcon size={17} className="text-sage-cyan" aria-hidden="true" />
                {activeTab && <span>{activeTab.label}</span>}
                <ChevronUp size={15} className="text-sage-secondary" aria-hidden="true" />
              </motion.button>
            ) : (
              <motion.div
                key="bar"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="pointer-events-auto w-full rounded-3xl border border-sage-border bg-sage-surface/95 p-1.5 shadow-lg shadow-black/30 backdrop-blur-xl"
              >
                <ul id="sage-nav-tabs" ref={tabsRef} className="flex items-stretch justify-between gap-1">
                  {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = isTabActive(tab.id, currentPage);
                    return (
                      <li key={tab.id} className="flex flex-1">
                        <button
                          type="button"
                          onClick={() => setPage(tab.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sage-cyan ${
                            isActive ? 'text-sage-cyan' : 'text-sage-secondary hover:text-sage-primary'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="sage-nav-indicator"
                              className="absolute inset-0 rounded-2xl bg-sage-elevated"
                              transition={{ duration: 0.2, ease: EASE }}
                              aria-hidden="true"
                            />
                          )}
                          <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} className="relative" aria-hidden="true" />
                          <span className="relative text-[11px] font-medium leading-tight">{tab.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </nav>
    </MotionConfig>
  );
}
