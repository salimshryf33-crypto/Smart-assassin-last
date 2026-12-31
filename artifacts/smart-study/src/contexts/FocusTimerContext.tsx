import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Toaster, toast } from 'sonner';
import { useAppStore } from '../store/useAppStore';
import { useStreak } from '../hooks/useStreak';

export type TimerMode = 'work' | 'break';

export const DURATION_PRESETS = [15, 25, 45, 60] as const;
export const BREAK_MINUTES = 5;

const STORAGE_KEY = 'smart-study-focus-timer';
const TICK_MS = 250;

export interface FocusSession {
  completedAt: number;
  minutes: number;
}

interface PersistedTimerState {
  endTime: number | null;
  remainingSeconds: number;
  isRunning: boolean;
  selectedMinutes: number;
  mode: TimerMode;
  sessionsDate: string;
  sessions: FocusSession[];
}

interface FocusTimerContextValue extends PersistedTimerState {
  totalSeconds: number;
  focusedMinutesToday: number;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  switchMode: (mode: TimerMode) => void;
  selectDuration: (minutes: number) => void;
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

const todayKey = () => new Date().toDateString();

const durationFor = (mode: TimerMode, selectedMinutes: number) =>
  (mode === 'work' ? selectedMinutes : BREAK_MINUTES) * 60;

const computeRemaining = (endTime: number) =>
  Math.max(0, Math.ceil((endTime - Date.now()) / 1000));

const DEFAULT_STATE: PersistedTimerState = {
  endTime: null,
  remainingSeconds: 25 * 60,
  isRunning: false,
  selectedMinutes: 25,
  mode: 'work',
  sessionsDate: todayKey(),
  sessions: [],
};

function loadState(): PersistedTimerState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = { ...DEFAULT_STATE, ...JSON.parse(raw) } as PersistedTimerState;
    if (parsed.sessionsDate !== todayKey()) {
      parsed.sessionsDate = todayKey();
      parsed.sessions = [];
    }
    if (parsed.isRunning && parsed.endTime) {
      parsed.remainingSeconds = computeRemaining(parsed.endTime);
    }
    return parsed;
  } catch {
    return DEFAULT_STATE;
  }
}

export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedTimerState>(loadState);
  const isArabic = useAppStore((s) => s.settings.language === 'Arabic');
  const { recordActivity } = useStreak();

  const recordActivityRef = useRef(recordActivity);
  const isArabicRef = useRef(isArabic);
  const completedEndTimeRef = useRef<number | null>(null);
  useEffect(() => { recordActivityRef.current = recordActivity; }, [recordActivity]);
  useEffect(() => { isArabicRef.current = isArabic; }, [isArabic]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable (private mode / quota) — timer still works in memory */
    }
  }, [state]);

  const completeCycle = useCallback((finished: PersistedTimerState) => {
    const ar = isArabicRef.current;
    if (finished.mode === 'work') {
      const minutes = finished.selectedMinutes;
      setState((prev) => {
        const sameDay = prev.sessionsDate === todayKey();
        return {
          ...prev,
          endTime: null,
          isRunning: false,
          mode: 'break',
          remainingSeconds: BREAK_MINUTES * 60,
          sessionsDate: todayKey(),
          sessions: [...(sameDay ? prev.sessions : []), { completedAt: Date.now(), minutes }],
        };
      });
      recordActivityRef.current('focus_session').catch(() => {});
      toast.success(ar ? 'أحسنت! اكتملت جلسة التركيز' : 'Great job! Focus session complete', {
        description: ar
          ? `أضفت ${minutes} دقيقة تركيز إلى رصيدك اليوم. خذ استراحة قصيرة.`
          : `You added ${minutes} focused minutes today. Take a short break.`,
      });
    } else {
      setState((prev) => ({
        ...prev,
        endTime: null,
        isRunning: false,
        mode: 'work',
        remainingSeconds: prev.selectedMinutes * 60,
      }));
      toast(ar ? 'انتهت الاستراحة' : 'Break is over', {
        description: ar ? 'جاهز لجلسة تركيز جديدة؟' : 'Ready for another focus session?',
      });
    }
  }, []);

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!state.isRunning || !state.endTime) return;

    const tick = () => {
      const current = stateRef.current;
      if (!current.isRunning || !current.endTime) return;
      const remaining = computeRemaining(current.endTime);
      if (remaining <= 0) {
        if (completedEndTimeRef.current === current.endTime) return;
        completedEndTimeRef.current = current.endTime;
        completeCycle(current);
        return;
      }
      if (remaining !== current.remainingSeconds) {
        setState((prev) => ({ ...prev, remainingSeconds: remaining }));
      }
    };

    tick();
    const id = window.setInterval(tick, TICK_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [state.isRunning, state.endTime, completeCycle]);

  const start = useCallback(() => {
    setState((prev) => {
      if (prev.isRunning) return prev;
      const seconds = prev.remainingSeconds > 0 ? prev.remainingSeconds : durationFor(prev.mode, prev.selectedMinutes);
      return { ...prev, isRunning: true, remainingSeconds: seconds, endTime: Date.now() + seconds * 1000 };
    });
  }, []);

  const pause = useCallback(() => {
    setState((prev) => {
      if (!prev.isRunning || !prev.endTime) return prev;
      return { ...prev, isRunning: false, endTime: null, remainingSeconds: computeRemaining(prev.endTime) };
    });
  }, []);

  const toggle = useCallback(() => {
    if (stateRef.current.isRunning) pause();
    else start();
  }, [pause, start]);

  const reset = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isRunning: false,
      endTime: null,
      remainingSeconds: durationFor(prev.mode, prev.selectedMinutes),
    }));
  }, []);

  const switchMode = useCallback((mode: TimerMode) => {
    setState((prev) => ({
      ...prev,
      mode,
      isRunning: false,
      endTime: null,
      remainingSeconds: durationFor(mode, prev.selectedMinutes),
    }));
  }, []);

  const selectDuration = useCallback((minutes: number) => {
    setState((prev) => {
      if (prev.isRunning) return prev;
      return { ...prev, mode: 'work', selectedMinutes: minutes, endTime: null, remainingSeconds: minutes * 60 };
    });
  }, []);

  const value = useMemo<FocusTimerContextValue>(() => {
    const sessions = state.sessionsDate === todayKey() ? state.sessions : [];
    return {
      ...state,
      sessions,
      totalSeconds: durationFor(state.mode, state.selectedMinutes),
      focusedMinutesToday: sessions.reduce((sum, s) => sum + s.minutes, 0),
      start,
      pause,
      toggle,
      reset,
      switchMode,
      selectDuration,
    };
  }, [state, start, pause, toggle, reset, switchMode, selectDuration]);

  return (
    <FocusTimerContext.Provider value={value}>
      {children}
      <Toaster
        theme="dark"
        position="top-center"
        richColors
        dir={isArabic ? 'rtl' : 'ltr'}
        toastOptions={{ className: 'font-sans' }}
      />
    </FocusTimerContext.Provider>
  );
}

export function useFocusTimer() {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) throw new Error('useFocusTimer must be used within FocusTimerProvider');
  return ctx;
}
