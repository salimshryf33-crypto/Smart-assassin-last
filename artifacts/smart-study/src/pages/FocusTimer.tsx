import { motion } from 'framer-motion';
import { Play, Pause, RotateCcw, Coffee, Brain, Trophy } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import PageWrapper from '../components/layout/PageWrapper';
import { formatTime } from '../utils/format';
import { DURATION_PRESETS, useFocusTimer, type TimerMode } from '../contexts/FocusTimerContext';

const RING_SIZE = 208;
const STROKE = 10;
const RADIUS = (RING_SIZE - STROKE) / 2 - 4;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const COPY = {
  en: {
    eyebrow: 'Productivity',
    title: 'Focus Timer',
    work: 'Focus',
    break: 'Break',
    deepFocus: 'Deep Focus',
    recharge: 'Recharge',
    start: 'Start',
    pause: 'Pause',
    reset: 'Reset timer',
    duration: 'Study duration',
    minuteShort: 'm',
    sessionsToday: 'Sessions Today',
    sessions: (n: number) => `${n} ${n === 1 ? 'session' : 'sessions'}`,
    summary: (min: number) => `completed today • ${min} min focused`,
  },
  ar: {
    eyebrow: 'الإنتاجية',
    title: 'مؤقت التركيز',
    work: 'تركيز',
    break: 'استراحة',
    deepFocus: 'تركيز عميق',
    recharge: 'استعادة النشاط',
    start: 'ابدأ التركيز',
    pause: 'إيقاف مؤقت',
    reset: 'إعادة ضبط المؤقت',
    duration: 'مدة المذاكرة',
    minuteShort: 'د',
    sessionsToday: 'جلسات اليوم',
    sessions: (n: number) => `${n} جلسات`,
    summary: (min: number) => `مكتملة اليوم • ${min} دقيقة تركيز`,
  },
} as const;

function ProgressRing({ progress, mode }: { progress: number; mode: TimerMode }) {
  const offset = CIRCUMFERENCE * (1 - progress);
  const center = RING_SIZE / 2;
  const gradientId = mode === 'work' ? 'focus-ring-gradient' : 'break-ring-gradient';

  return (
    <svg
      viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
      className="absolute inset-0 h-full w-full -rotate-90"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="focus-ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <linearGradient id="break-ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <circle cx={center} cy={center} r={RADIUS} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={STROKE} />
      <circle
        cx={center}
        cy={center}
        r={RADIUS}
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={offset}
        className="transition-[stroke-dashoffset] duration-500 ease-linear"
      />
    </svg>
  );
}

export default function FocusTimer() {
  const isArabic = useAppStore((s) => s.settings.language === 'Arabic');
  const t = isArabic ? COPY.ar : COPY.en;
  const {
    mode,
    isRunning,
    remainingSeconds,
    totalSeconds,
    selectedMinutes,
    sessions,
    focusedMinutesToday,
    toggle,
    reset,
    switchMode,
    selectDuration,
  } = useFocusTimer();

  const isWork = mode === 'work';
  const progress = totalSeconds > 0 ? Math.min(1, Math.max(0, 1 - remainingSeconds / totalSeconds)) : 0;
  const sessionCount = sessions.length;

  return (
    <PageWrapper>
      <div dir={isArabic ? 'rtl' : 'ltr'} className="flex flex-col items-center px-5 pt-14 pb-32">
        <header className="mb-8 w-full">
          <p className="text-xs font-medium uppercase tracking-widest text-slate-500">{t.eyebrow}</p>
          <h1 className="text-2xl font-bold text-white">{t.title}</h1>
        </header>

        <div
          role="tablist"
          aria-label={t.title}
          className="flex rounded-2xl border border-white/10 bg-white/5 p-1 backdrop-blur-md"
        >
          {(['work', 'break'] as const).map((m) => {
            const active = mode === m;
            return (
              <motion.button
                key={m}
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.95 }}
                onClick={() => switchMode(m)}
                className={`relative flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors duration-200 ${
                  active ? (m === 'work' ? 'text-sky-400' : 'text-emerald-400') : 'text-slate-500'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="mode-indicator"
                    className={`absolute inset-0 rounded-xl border ${
                      m === 'work' ? 'border-sky-400/25 bg-sky-500/10' : 'border-emerald-400/25 bg-emerald-500/10'
                    }`}
                    transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                  />
                )}
                {m === 'work' ? <Brain size={14} className="relative z-10" /> : <Coffee size={14} className="relative z-10" />}
                <span className="relative z-10">{m === 'work' ? t.work : t.break}</span>
              </motion.button>
            );
          })}
        </div>

        <div role="group" aria-label={t.duration} className="mt-4 mb-4 flex items-center gap-2">
          {DURATION_PRESETS.map((minutes) => {
            const active = isWork && selectedMinutes === minutes;
            return (
              <motion.button
                key={minutes}
                whileTap={isRunning ? undefined : { scale: 0.94 }}
                onClick={() => selectDuration(minutes)}
                disabled={isRunning}
                aria-pressed={active}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold tabular-nums backdrop-blur-md transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
                  active
                    ? 'border-sky-400/70 bg-sky-500/15 text-sky-300 shadow-[0_0_12px_rgba(14,165,233,0.35)]'
                    : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/20 hover:text-slate-200'
                }`}
              >
                {minutes} {t.minuteShort}
              </motion.button>
            );
          })}
        </div>

        <div className="relative isolate mx-auto my-4 flex h-52 w-52 items-center justify-center">
          <div
            aria-hidden="true"
            className={`absolute inset-0 -z-10 rounded-full blur-2xl transition-opacity duration-700 ${
              isWork ? 'bg-sky-500/20' : 'bg-emerald-500/20'
            } ${isRunning ? 'opacity-100' : 'opacity-70'}`}
          />
          <ProgressRing progress={progress} mode={mode} />
          <div className="relative flex flex-col items-center gap-1 text-center" dir="ltr">
            <p
              className={`font-mono text-4xl font-bold tabular-nums tracking-tight ${isWork ? 'text-sky-400' : 'text-emerald-400'}`}
              role="timer"
              aria-live="off"
            >
              {formatTime(remainingSeconds)}
            </p>
            <p className="text-xs font-medium text-slate-400" dir={isArabic ? 'rtl' : 'ltr'}>
              {isWork ? t.deepFocus : t.recharge}
            </p>
          </div>
        </div>

        <div className="mt-4 mb-8 flex items-center gap-4">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={reset}
            aria-label={t.reset}
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md"
          >
            <RotateCcw size={18} className="text-slate-400" />
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.95 }}
            whileHover={{ scale: 1.02 }}
            onClick={toggle}
            className={`flex h-16 min-w-36 items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold text-white ${
              isWork
                ? 'bg-gradient-to-br from-sky-500 to-sky-400 shadow-[0_6px_24px_rgba(14,165,233,0.35)]'
                : 'bg-gradient-to-br from-emerald-500 to-emerald-400 shadow-[0_6px_24px_rgba(16,185,129,0.35)]'
            }`}
          >
            {isRunning ? (
              <>
                <Pause size={18} /> {t.pause}
              </>
            ) : (
              <>
                <Play size={18} fill="currentColor" /> {t.start}
              </>
            )}
          </motion.button>
        </div>

        <section className="w-full" aria-labelledby="sessions-today-heading">
          <h2
            id="sessions-today-heading"
            className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            {t.sessionsToday}
          </h2>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15">
              <Trophy size={18} className="text-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold text-white tabular-nums">{t.sessions(sessionCount)}</p>
              <p className="text-xs text-slate-400 tabular-nums">{t.summary(focusedMinutesToday)}</p>
            </div>
          </div>

          <div className="mt-5 flex justify-center gap-2" aria-hidden="true">
            {Array.from({ length: Math.max(4, sessionCount + 1) }, (_, i) => (
              <motion.div
                key={i}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: i * 0.05 }}
                className={`h-3 w-3 rounded-full ${
                  i < sessionCount ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)]' : 'bg-white/10'
                }`}
              />
            ))}
          </div>
        </section>
      </div>
    </PageWrapper>
  );
}
