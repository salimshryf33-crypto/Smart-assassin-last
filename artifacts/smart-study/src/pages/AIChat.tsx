import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  Send, Trash2, Brain, Sparkles, MessageCircle, BookOpen, Zap,
  CheckCircle2, XCircle, ChevronRight, BookMarked,
  StickyNote, GraduationCap, Puzzle, Crown, BarChart3, RefreshCw, X,
  MoreHorizontal, ChevronDown, Plus,
} from 'lucide-react';
import SageSheet from '../components/ui/SageSheet';
import { useNavUIStore } from '../store/useNavUIStore';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../contexts/AuthContext';
import { addChatMessageFS, clearChatMessages, saveFlashcard } from '../lib/firestore';
import { useStreak } from '../hooks/useStreak';
import EmptyState from '../components/ui/EmptyState';
import { CurriculumContext } from '../utils/ai';
import { getSubjects, getSubjectLabel } from '../utils/curriculum';
import { formatDate } from '../utils/format';
import { orchestrate, type UnderstandingCheck, type EvaluationResult } from '../lib/engines/aiOrchestrator';
import { evaluateAnswer } from '../lib/engines/flashcardGenEngine';
import { resourceIdToMode, DEFAULT_MODE } from '../lib/engines/contextMode';

// ─── Resource categories ──────────────────────────────────────────────────────

type FreeResourceId = 'curriculum' | 'notes' | 'exams' | 'quiz';
type PremiumResourceId = 'smart_quiz' | 'ai_revision' | 'analytics';
type ResourceId = FreeResourceId | PremiumResourceId;

interface ResourceItem {
  id: ResourceId;
  label: string;
  description: string;
  icon: typeof BookMarked;
  color: string;
  premium?: boolean;
}

const RESOURCE_ITEMS: ResourceItem[] = [
  {
    id: 'curriculum',
    label: 'كتب المنهج',
    description: 'اشرح من الكتاب المدرسي',
    icon: BookMarked,
    color: '#00c6ff',
  },
  {
    id: 'notes',
    label: 'ملاحظاتي',
    description: 'ذاكر من ملاحظاتك',
    icon: StickyNote,
    color: '#34d399',
  },
  {
    id: 'exams',
    label: 'بنك الامتحانات',
    description: 'تدرب على أسئلة الامتحانات',
    icon: GraduationCap,
    color: '#f59e0b',
  },
  {
    id: 'quiz',
    label: 'اختبار تفاعلي',
    description: 'اختبر نفسك فوراً',
    icon: Puzzle,
    color: '#a78bfa',
  },
  {
    id: 'smart_quiz',
    label: 'اختبارات ذكية',
    description: 'أسئلة مُولَّدة بالذكاء الاصطناعي',
    icon: Crown,
    color: '#f59e0b',
    premium: true,
  },
  {
    id: 'ai_revision',
    label: 'مراجعة AI',
    description: 'خطة مراجعة مخصصة لك',
    icon: RefreshCw,
    color: '#f472b6',
    premium: true,
  },
  {
    id: 'analytics',
    label: 'تحليل الأداء',
    description: 'تقرير نقاط ضعفك وقوتك',
    icon: BarChart3,
    color: '#fb923c',
    premium: true,
  },
];

const RESOURCE_LABELS: Partial<Record<ResourceId, string>> = {
  curriculum: 'كتب المنهج',
  notes: 'ملاحظاتي',
  exams: 'بنك الامتحانات',
  quiz: 'اختبار تفاعلي',
};

// ─── Typing indicator ─────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      className="flex items-center gap-3 px-5"
      role="status"
      aria-label="Sage يكتب"
    >
      <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg border border-sage-border bg-sage-elevated">
        <Brain size={14} className="text-sage-cyan" aria-hidden="true" />
      </div>
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            animate={{ opacity: [0.25, 1, 0.25] }}
            transition={{ duration: 0.9, delay: i * 0.18, repeat: Infinity }}
            className="h-1.5 w-1.5 rounded-full bg-sage-cyan"
          />
        ))}
      </div>
    </motion.div>
  );
}

// ─── Markdown styles ──────────────────────────────────────────────────────────

const markdownStyles = `
  .sage-md { font-size: 16px; line-height: 1.7; color: var(--text-primary, #e2e8f0); }
  .sage-md p { margin: 0 0 0.75em 0; line-height: 1.7; }
  .sage-md p:last-child { margin-bottom: 0; }
  .sage-md strong { color: var(--text-primary, #e2e8f0); font-weight: 600; }
  .sage-md em { color: var(--text-secondary, #94a3b8); font-style: italic; }
  .sage-md ul, .sage-md ol { margin: 0.4em 0 0.75em 0; padding-inline-start: 1.25em; }
  .sage-md ul { list-style: disc; }
  .sage-md ol { list-style: decimal; }
  .sage-md li { margin-bottom: 0.3em; line-height: 1.7; }
  .sage-md h1, .sage-md h2, .sage-md h3 {
    font-weight: 600; margin: 0.9em 0 0.4em 0; color: var(--text-primary, #f1f5f9); line-height: 1.4;
  }
  .sage-md h1 { font-size: 1.15em; }
  .sage-md h2 { font-size: 1.05em; }
  .sage-md h3 { font-size: 1em; color: var(--accent-cyan, #00c6ff); }
  .sage-md code {
    background: rgba(0,198,255,0.1); color: #7dd3fc;
    padding: 0.1em 0.4em; border-radius: 4px; font-size: 0.85em;
    border: 1px solid rgba(0,198,255,0.15);
  }
  .sage-md pre {
    background: rgba(0,0,0,0.35); border: 1px solid rgba(255,255,255,0.08);
    border-radius: 10px; padding: 0.75em 1em; margin: 0.5em 0; overflow-x: auto;
  }
  .sage-md pre code { background: none; border: none; padding: 0; font-size: 0.82em; color: #e2e8f0; }
  .sage-md blockquote {
    border-inline-start: 3px solid rgba(56,189,248,0.4); margin: 0.4em 0;
    padding: 0.2em 0.8em; color: #94a3b8; font-style: italic;
  }
  .sage-md hr { border: none; border-top: 1px solid rgba(255,255,255,0.08); margin: 0.6em 0; }
  .sage-md a { color: #38bdf8; text-decoration: underline; text-decoration-color: rgba(56,189,248,0.4); }
  .sage-md .katex { color: #e2e8f0; font-size: 1em; }
  .sage-md .katex-display {
    margin: 0.75em 0; overflow-x: auto; overflow-y: hidden;
    padding: 0.6em 1em;
    background: rgba(0,198,255,0.05);
    border: 1px solid rgba(0,198,255,0.12);
    border-radius: 10px;
  }
  .sage-md .katex-display .katex { color: #f1f5f9; font-size: 1.1em; }
  .sage-md .katex .mfrac .frac-line { border-color: #94a3b8; }
  .sage-md .katex .sqrt > .root { color: #7dd3fc; }
  .sage-md .katex .mop { color: #93c5fd; }
  .sage-md .katex .mord.text { color: #e2e8f0; }
`;

// ─── Toast ────────────────────────────────────────────────────────────────────

function CardGeneratedToast({ count, onDismiss }: { count: number; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.95 }}
      className="mx-4 mb-2 flex items-center gap-2.5 rounded-2xl px-4 py-3"
      style={{
        background: 'linear-gradient(135deg, rgba(0,198,255,0.12), rgba(0,144,255,0.08))',
        border: '1px solid rgba(0,198,255,0.2)',
      }}
    >
      <Zap size={14} className="text-[#00c6ff] flex-shrink-0" />
      <p className="flex-1 text-xs font-medium text-slate-300">
        {count === 1
          ? '١ بطاقة جديدة أُضيفت تلقائياً!'
          : `${count} بطاقات جديدة أُضيفت تلقائياً!`}
      </p>
      <button onClick={onDismiss}>
        <XCircle size={14} className="text-slate-500" />
      </button>
    </motion.div>
  );
}

// ─── Understanding Check Panel ────────────────────────────────────────────────

function UnderstandingCheckPanel({
  check,
  category,
  onResult,
  onDismiss,
}: {
  check: UnderstandingCheck;
  category: string;
  onResult: (result: EvaluationResult) => void;
  onDismiss: () => void;
}) {
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!answer.trim() || loading) return;
    setLoading(true);
    try {
      const result = await evaluateAnswer({ check, studentAnswer: answer.trim(), category });
      onResult(result);
    } catch {
      onResult({ understood: true, feedback: 'تعذر التقييم. استمر في الدراسة!', mistakeCard: null });
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      className="mx-4 mb-2 overflow-hidden rounded-2xl"
      style={{
        background: 'rgba(245,158,11,0.06)',
        border: '1px solid rgba(245,158,11,0.18)',
      }}
    >
      <div className="px-4 pt-3 pb-2">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Brain size={13} className="text-amber-400" />
            <span className="text-xs font-semibold text-amber-400">اختبر فهمك</span>
          </div>
          <button onClick={onDismiss} className="text-slate-600">
            <XCircle size={14} />
          </button>
        </div>
        <p className="mb-2.5 text-sm font-medium text-white leading-relaxed">{check.question}</p>
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="اكتب إجابتك هنا..."
          rows={2}
          className="w-full resize-none rounded-xl p-2.5 text-sm text-white placeholder-slate-600 outline-none"
          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
        />
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleSubmit}
          disabled={!answer.trim() || loading}
          className="mt-2 w-full rounded-xl py-2.5 text-xs font-semibold transition-all"
          style={{
            background: answer.trim() && !loading ? 'rgba(245,158,11,0.2)' : 'rgba(255,255,255,0.04)',
            border: answer.trim() && !loading ? '1px solid rgba(245,158,11,0.35)' : '1px solid rgba(255,255,255,0.06)',
            color: answer.trim() && !loading ? '#fbbf24' : '#475569',
          }}
        >
          {loading ? 'جاري التقييم...' : 'تحقق من إجابتي'}
        </motion.button>
      </div>
    </motion.div>
  );
}

// ─── Understanding Result Panel ───────────────────────────────────────────────

function UnderstandingResultPanel({
  result,
  onDismiss,
}: {
  result: EvaluationResult;
  onDismiss: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="mx-4 mb-2 rounded-2xl px-4 py-3"
      style={{
        background: result.understood ? 'rgba(52,211,153,0.06)' : 'rgba(248,113,113,0.06)',
        border: `1px solid ${result.understood ? 'rgba(52,211,153,0.2)' : 'rgba(248,113,113,0.2)'}`,
      }}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {result.understood ? (
            <CheckCircle2 size={13} className="text-emerald-400" />
          ) : (
            <XCircle size={13} className="text-red-400" />
          )}
          <span
            className={`text-xs font-semibold ${result.understood ? 'text-emerald-400' : 'text-red-400'}`}
          >
            {result.understood ? 'ممتاز! فهمت المفهوم' : 'راجع هذا المفهوم'}
          </span>
        </div>
        <button onClick={onDismiss} className="text-slate-600">
          <XCircle size={13} />
        </button>
      </div>
      <p className="text-xs text-slate-300 leading-relaxed">{result.feedback}</p>
      {!result.understood && result.mistakeCard && (
        <p className="mt-1.5 text-[11px] text-amber-400/70 flex items-center gap-1">
          <Zap size={10} />
          بطاقة مراجعة أُضيفت لنقطة الضعف هذه
        </p>
      )}
    </motion.div>
  );
}

// ─── Resource Drawer ──────────────────────────────────────────────────────────

function ResourceDrawer({
  activeResource,
  onSelect,
  onClose,
}: {
  activeResource: FreeResourceId | null;
  onSelect: (id: FreeResourceId) => void;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-end justify-center"
      style={{ background: 'rgba(10,15,30,0.7)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      data-nav-ignore-scroll
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="مصادر التعلم"
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[430px] rounded-t-3xl p-5"
        style={{
          background: 'var(--bg-surface, #0d1426)',
          border: '1px solid var(--border-subtle, rgba(255,255,255,0.08))',
          borderBottom: 'none',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)',
        }}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">مصادر التعلم</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">اختر المصدر الذي يستخدمه Sage</p>
          </div>
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <X size={15} className="text-slate-400" />
          </motion.button>
        </div>

        {/* Free resources */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {RESOURCE_ITEMS.filter((r) => !r.premium).map((item) => {
            const Icon = item.icon;
            const isActive = activeResource === item.id;
            return (
              <motion.button
                key={item.id}
                whileTap={{ scale: 0.96 }}
                onClick={() => { onSelect(item.id as FreeResourceId); onClose(); }}
                className="flex items-center gap-3 rounded-2xl p-3 text-left transition-all"
                style={{
                  background: isActive ? `${item.color}18` : 'rgba(255,255,255,0.03)',
                  border: isActive ? `1px solid ${item.color}40` : '1px solid rgba(255,255,255,0.07)',
                }}
              >
                <div
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl"
                  style={{ background: `${item.color}18`, border: `1px solid ${item.color}30` }}
                >
                  <Icon size={16} style={{ color: item.color }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white leading-tight">{item.label}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{item.description}</p>
                </div>
                {isActive && (
                  <CheckCircle2 size={13} style={{ color: item.color }} className="flex-shrink-0 mr-auto" />
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Premium divider */}
        <div className="flex items-center gap-2 mb-3">
          <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.06)' }} />
          <span className="text-[10px] font-medium text-slate-600 flex items-center gap-1">
            <Crown size={10} className="text-amber-500" />
            قريباً — مميزات متقدمة
          </span>
          <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.06)' }} />
        </div>

        {/* Premium resources — visible but locked */}
        <div className="grid grid-cols-3 gap-2">
          {RESOURCE_ITEMS.filter((r) => r.premium).map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="flex flex-col items-center gap-2 rounded-2xl p-3 relative overflow-hidden"
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.06)',
                }}
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl opacity-40"
                  style={{ background: `${item.color}15`, border: `1px solid ${item.color}20` }}
                >
                  <Icon size={16} style={{ color: item.color }} />
                </div>
                <p className="text-[10px] font-medium text-slate-600 text-center leading-tight">{item.label}</p>
                <div
                  className="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded-md px-1 py-0.5"
                  style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.25)' }}
                >
                  <Crown size={8} className="text-amber-400" />
                  <span className="text-[8px] font-bold text-amber-400">PRO</span>
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Message bubble ───────────────────────────────────────────────────────────

function MessageBubble({ message }: { message: { id: string; role: 'user' | 'assistant'; content: string; timestamp: number } }) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="flex flex-col items-end gap-1 px-5"
      >
        <div className="max-w-[85%] rounded-2xl rounded-ee-md border border-sage-border bg-sage-elevated px-4 py-2.5 text-base text-sage-primary">
          <span dir="auto" className="block whitespace-pre-wrap leading-relaxed">{message.content}</span>
        </div>
        <span className="px-1 text-xs text-sage-secondary tabular-nums">{formatDate(message.timestamp)}</span>
      </motion.div>
    );
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="flex flex-col gap-2 px-5"
    >
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg border border-sage-border bg-sage-elevated">
          <Brain size={14} className="text-sage-cyan" aria-hidden="true" />
        </div>
        <span className="text-sm font-semibold text-sage-primary">Sage</span>
        <span className="text-xs text-sage-secondary tabular-nums">{formatDate(message.timestamp)}</span>
      </div>
      <style>{markdownStyles}</style>
      <div className="sage-md" dir="auto">
        <ReactMarkdown
          remarkPlugins={[remarkMath]}
          rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false, errorColor: '#cc0000' }]]}
        >
          {message.content}
        </ReactMarkdown>
      </div>
    </motion.article>
  );
}

// ─── Suggested prompts ────────────────────────────────────────────────────────

const SUGGESTED_PROMPTS = [
  'Help me study for my biology exam',
  'Explain quantum mechanics simply',
  'Give me a study schedule for this week',
  "I'm feeling overwhelmed with studying",
];

// ─── Main component ───────────────────────────────────────────────────────────

export default function AIChat() {
  const chatMessages = useAppStore((s) => s.chatMessages);
  const addChatMessage = useAppStore((s) => s.addChatMessage);
  const clearChat = useAppStore((s) => s.clearChat);
  const flashcards = useAppStore((s) => s.flashcards);
  const addFlashcardLocal = useAppStore((s) => s.addFlashcardLocal);
  const studentProfile = useAppStore((s) => s.studentProfile);
  const { user } = useAuth();
  const { recordActivity } = useStreak();

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [showSubjectPicker, setShowSubjectPicker] = useState(false);
  const [toastCount, setToastCount] = useState(0);
  const [understandingCheck, setUnderstandingCheck] = useState<UnderstandingCheck | null>(null);
  const [checkResult, setCheckResult] = useState<EvaluationResult | null>(null);
  const [showResourceDrawer, setShowResourceDrawer] = useState(false);
  const [activeResource, setActiveResource] = useState<FreeResourceId | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const navCollapsed = useNavUIStore((s) => s.collapsed);
  const setNavCollapsed = useNavUIStore((s) => s.setCollapsed);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setKeyboardInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input]);

  const subjects = getSubjects(
    studentProfile?.country ?? '',
    studentProfile?.level ?? '',
    studentProfile?.track ?? ''
  );

  const curriculum: CurriculumContext = {
    country: studentProfile?.country ?? '',
    level: studentProfile?.level ?? '',
    track: studentProfile?.track ?? '',
    subject: selectedSubject,
  };

  const activeSubjectLabel = getSubjectLabel(subjects, selectedSubject);
  const activeResourceLabel = activeResource ? (RESOURCE_LABELS[activeResource] ?? null) : null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isTyping, understandingCheck, checkResult]);


  const saveGeneratedCards = useCallback(
    (cards: Parameters<typeof addFlashcardLocal>[0][]) => {
      for (const cardData of cards) {
        addFlashcardLocal(cardData);
        if (user?.uid) {
          saveFlashcard(user.uid, cardData).catch((err) =>
            console.error('[Orchestrator] Firestore card save failed:', err)
          );
        }
      }
    },
    [user, addFlashcardLocal]
  );

  const handleCheckResult = useCallback(
    async (result: EvaluationResult) => {
      setCheckResult(result);
      setUnderstandingCheck(null);

      if (!result.understood && result.mistakeCard) {
        const mistakeCardFull = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          createdAt: Date.now(),
          reviewCount: 0,
          front: result.mistakeCard.question,
          back: result.mistakeCard.answer,
          category: result.mistakeCard.category,
          source: 'student_mistake' as const,
          status: 'new' as const,
          easeFactor: 2.5,
          interval: 1,
          repetitions: 0,
          nextReviewDate: Date.now(),
          curriculumTag: {
            country: studentProfile?.country ?? '',
            level: studentProfile?.level ?? '',
            track: studentProfile?.track ?? '',
            subject: selectedSubject ?? '',
          },
        };
        addFlashcardLocal(mistakeCardFull);
        if (user?.uid) {
          saveFlashcard(user.uid, mistakeCardFull).catch(() => {});
        }
      }
    },
    [studentProfile, selectedSubject, user, addFlashcardLocal]
  );

  const sendMessage = async (text?: string) => {
    const content = (text || input).trim();
    if (!content || isTyping) return;

    setInput('');
    setUnderstandingCheck(null);
    setCheckResult(null);

    const userMsg = { role: 'user' as const, content, timestamp: Date.now() };
    addChatMessage({ role: 'user', content });
    if (user?.uid) {
      addChatMessageFS(user.uid, userMsg).catch(() => {});
    }
    setIsTyping(true);

    try {
      const history = chatMessages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : ('user' as 'user' | 'model'),
        parts: [{ text: m.content }],
      }));

      const result = await orchestrate(
        {
          message: content,
          history,
          curriculum,
          existingCards: flashcards,
          studentProfile: {
            country: studentProfile?.country ?? '',
            level: studentProfile?.level ?? '',
            track: studentProfile?.track ?? '',
          },
          mode: activeResource ? resourceIdToMode(activeResource) : DEFAULT_MODE,
        },
        {
          generateFlashcards: true,
          onCardsGenerated: (cardResult) => {
            if (cardResult.cards.length > 0) {
              const fullCards = cardResult.cards.map((cardData) => ({
                ...cardData,
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
                createdAt: Date.now(),
                reviewCount: 0,
              }));
              saveGeneratedCards(fullCards);
              setToastCount(cardResult.cards.length);
            }
            if (cardResult.understandingCheck) {
              setUnderstandingCheck((prev) => prev ?? cardResult.understandingCheck);
              setCheckResult(null);
            }
          },
        }
      );

      const response = result.answer.text;

      addChatMessage({ role: 'assistant', content: response });
      if (user?.uid) {
        addChatMessageFS(user.uid, {
          role: 'assistant',
          content: response,
          timestamp: Date.now(),
        }).catch(() => {});
      }

      if (!result.answer.noSubject && !result.answer.noContext) {
        recordActivity('ai_chat', { messageText: content }).catch(() => {});
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const isQuota =
        msg.includes('QUOTA_EXCEEDED') ||
        msg.includes('quota_exceeded') ||
        msg.includes('429') ||
        msg.includes('quota');
      const isNoKey =
        msg.includes('NO_API_KEY') ||
        msg.includes('not configured') ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('API key not valid');
      const errorContent = isQuota
        ? 'تجاوزت الحد المجاني لـ Gemini API اليوم. جرب مجدداً غداً أو فعّل الفاتورة على Google AI Studio.'
        : isNoKey
          ? 'مفتاح API غير صحيح أو غير موجود. أضف مفتاحك من الإعدادات أو من Secrets.'
          : `خطأ في الاتصال: ${msg}`;
      addChatMessage({ role: 'assistant', content: errorContent });
    } finally {
      setIsTyping(false);
    }
  };

  const handleClearChat = () => {
    clearChat();
    setUnderstandingCheck(null);
    setCheckResult(null);
    if (user?.uid) {
      clearChatMessages(user.uid).catch(() => {});
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const aiCardsCount = flashcards.filter((c) => c.source && c.source !== 'manual').length;
  const activeSubjectIcon = subjects.find((s) => s.id === selectedSubject)?.icon;
  const COMPOSER_BASE_BOTTOM = 84;
  const composerTargetBottom = keyboardInset > 0 ? keyboardInset + 8 : navCollapsed ? 64 : COMPOSER_BASE_BOTTOM;
  const composerShift = COMPOSER_BASE_BOTTOM - composerTargetBottom;

  return (
    <MotionConfig reducedMotion="user">
    <div className="sage-ui flex min-h-screen flex-col bg-sage-canvas">
      {/* ── Header ── */}
      <header className="sticky top-0 z-30 flex-shrink-0 border-b border-sage-border bg-sage-canvas/90 backdrop-blur-xl">
        <div
          className="flex items-center justify-between gap-3 px-4 pb-3"
          style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 20px)' }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-sage-border bg-sage-elevated">
              <Brain size={18} className="text-sage-cyan" aria-hidden="true" />
            </div>
            <div className="flex min-w-0 flex-col">
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-semibold leading-tight text-sage-primary">Sage</h1>
                <Sparkles size={12} className="text-sage-cyan" aria-hidden="true" />
              </div>
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
                <p className="truncate text-xs leading-tight text-sage-secondary">
                  <bdi>
                    {activeSubjectLabel
                      ? activeResourceLabel
                        ? `${activeSubjectLabel} · ${activeResourceLabel}`
                        : activeSubjectLabel
                      : 'اختر مادة للبدء'}
                  </bdi>
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-shrink-0 items-center gap-1">
            {aiCardsCount > 0 && (
              <div className="flex h-8 items-center gap-1 rounded-full border border-sage-border bg-sage-surface px-2.5 text-sage-cyan">
                <Zap size={12} aria-hidden="true" />
                <span className="text-xs font-medium" dir="ltr">
                  <span className="tabular-nums">{aiCardsCount}</span> AI cards
                </span>
              </div>
            )}
            {chatMessages.length > 0 && (
              <div className="relative">
                <button
                  ref={menuButtonRef}
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="خيارات المحادثة"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-sage-secondary transition-colors duration-150 hover:bg-sage-elevated hover:text-sage-primary focus-visible:outline-2 focus-visible:outline-sage-cyan"
                >
                  <MoreHorizontal size={20} aria-hidden="true" />
                </button>
                <AnimatePresence>
                  {menuOpen && (
                    <>
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-hidden="true"
                        className="fixed inset-0 z-40 cursor-default"
                        onClick={() => setMenuOpen(false)}
                      />
                      <motion.div
                        role="menu"
                        initial={{ opacity: 0, y: -4, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.15 }}
                        className="absolute end-0 top-12 z-50 min-w-44 rounded-2xl border border-sage-border bg-sage-surface p-1 shadow-xl shadow-black/40"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          autoFocus
                          onClick={() => { setMenuOpen(false); setConfirmClear(true); }}
                          className="flex h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-red-300 transition-colors duration-150 hover:bg-sage-elevated focus-visible:outline-2 focus-visible:outline-sage-cyan"
                        >
                          <Trash2 size={16} aria-hidden="true" />
                          Clear
                        </button>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {subjects.length > 0 && !selectedSubject && (
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setShowSubjectPicker(true)}
            className="mx-4 mb-3 flex min-h-11 items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-start text-sm text-amber-300"
            style={{ width: 'calc(100% - 2rem)' }}
          >
            <BookOpen size={14} className="flex-shrink-0" aria-hidden="true" />
            اختر مادة من القائمة أعلاه حتى يبدأ Sage في التدريس
          </motion.button>
        )}
      </header>

      {/* ── Messages ── */}
      <div
        className="flex-1 py-6"
        style={{ paddingBottom: 'calc(250px + env(safe-area-inset-bottom, 0px))' }}
      >
        {chatMessages.length === 0 ? (
          <div className="flex min-h-[400px] flex-col items-center justify-center px-5">
            <EmptyState
              icon={<MessageCircle size={32} />}
              title="Meet Sage, your AI mentor"
              description="I'm here to help you understand any subject, stay motivated, and study smarter. What would you like to explore today?"
            />
            <div className="flex w-full flex-col gap-2">
              <p className="mb-1 text-center text-xs font-medium uppercase tracking-wider text-sage-secondary">Suggested</p>
              {SUGGESTED_PROMPTS.map((prompt, i) => (
                <motion.button
                  key={prompt}
                  type="button"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => sendMessage(prompt)}
                  dir="auto"
                  className="min-h-12 w-full rounded-2xl border border-sage-border bg-sage-surface px-4 py-3 text-start text-[15px] text-sage-primary transition-colors duration-150 hover:bg-sage-elevated focus-visible:outline-2 focus-visible:outline-sage-cyan"
                >
                  {prompt}
                </motion.button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-7" role="log" aria-live="polite">
            {chatMessages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            <AnimatePresence>{isTyping && <TypingIndicator />}</AnimatePresence>
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* ── Bottom panel: toast + understanding check + composer ── */}
      <motion.div
        className="fixed inset-x-0 z-40 mx-auto max-w-[430px]"
        style={{ bottom: `calc(${COMPOSER_BASE_BOTTOM}px + env(safe-area-inset-bottom, 0px))` }}
        animate={{ y: composerShift }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <AnimatePresence>
          {toastCount > 0 && (
            <CardGeneratedToast count={toastCount} onDismiss={() => setToastCount(0)} />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {understandingCheck && !checkResult && (
            <UnderstandingCheckPanel
              check={understandingCheck}
              category={selectedSubject ?? 'General'}
              onResult={handleCheckResult}
              onDismiss={() => setUnderstandingCheck(null)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {checkResult && (
            <UnderstandingResultPanel
              result={checkResult}
              onDismiss={() => setCheckResult(null)}
            />
          )}
        </AnimatePresence>

        <div
          className="px-3 pb-1 pt-3"
          style={{ background: 'linear-gradient(to top, var(--bg-canvas) 70%, transparent)' }}
        >
          <div className="flex flex-col gap-1 rounded-3xl border border-sage-border bg-sage-surface p-2 shadow-lg shadow-black/20 transition-colors duration-150 focus-within:border-sage-cyan/40">
            <label htmlFor="sage-chat-input" className="sr-only">Ask Sage anything...</label>
            <textarea
              id="sage-chat-input"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setNavCollapsed(true)}
              placeholder="Ask Sage anything..."
              rows={1}
              dir="auto"
              className="w-full resize-none bg-transparent px-3 pt-2 text-base leading-relaxed text-sage-primary outline-none placeholder:text-sage-secondary"
              style={{ maxHeight: '120px' }}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowResourceDrawer(true)}
                aria-haspopup="dialog"
                aria-label="مصادر التعلم"
                className={`flex h-11 min-w-11 flex-shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sage-cyan ${
                  activeResource
                    ? 'border-sage-cyan/40 bg-sage-cyan/10 text-sage-cyan'
                    : 'border-sage-border bg-sage-elevated text-sage-secondary hover:text-sage-primary'
                }`}
              >
                <Plus size={18} aria-hidden="true" />
                {activeResource && (
                  <span className="max-w-24 truncate text-xs font-medium">{RESOURCE_LABELS[activeResource]}</span>
                )}
              </button>

              {subjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSubjectPicker(true)}
                  aria-haspopup="dialog"
                  className={`flex h-11 min-w-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sage-cyan ${
                    selectedSubject
                      ? 'border-sage-border bg-sage-elevated text-sage-primary'
                      : 'border-amber-400/25 bg-amber-400/5 text-amber-300'
                  }`}
                >
                  {activeSubjectIcon ? (
                    <span aria-hidden="true">{activeSubjectIcon}</span>
                  ) : (
                    <BookOpen size={15} className="flex-shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{activeSubjectLabel || 'اختر مادة للبدء'}</span>
                  <ChevronDown size={14} className="flex-shrink-0 opacity-70" aria-hidden="true" />
                </button>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => sendMessage()}
                disabled={!input.trim() || isTyping}
                aria-label="إرسال"
                className={`ms-auto flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sage-cyan ${
                  input.trim() && !isTyping
                    ? 'bg-sage-cyan text-sage-canvas'
                    : 'bg-sage-elevated text-sage-secondary'
                }`}
              >
                <Send size={17} aria-hidden="true" />
              </motion.button>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-center gap-1 text-sage-secondary">
            <Zap size={10} aria-hidden="true" />
            <span className="text-xs">بطاقات تُنشأ تلقائياً من المحادثة</span>
            <ChevronRight size={10} aria-hidden="true" />
          </div>
        </div>
      </motion.div>

      {/* ── Subject sheet ── */}
      <SageSheet open={showSubjectPicker} onClose={() => setShowSubjectPicker(false)} title="المواد">
        <ul className="flex flex-col gap-2 pb-2">
          {subjects.map((s) => {
            const isActive = selectedSubject === s.id;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => { setSelectedSubject(isActive ? null : s.id); setShowSubjectPicker(false); }}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 py-2 text-start text-[15px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sage-cyan ${
                    isActive
                      ? 'border-sage-cyan/40 bg-sage-cyan/10 text-sage-primary'
                      : 'border-sage-border bg-sage-elevated/60 text-sage-primary hover:bg-sage-elevated'
                  }`}
                >
                  <span className="text-lg" aria-hidden="true">{s.icon}</span>
                  <span className="flex-1">{s.label}</span>
                  {isActive && <CheckCircle2 size={18} className="text-sage-cyan" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      </SageSheet>

      {/* ── Clear confirmation ── */}
      <SageSheet open={confirmClear} onClose={() => setConfirmClear(false)} title="مسح المحادثة؟">
        <div className="flex gap-2 pb-2 pt-1">
          <button
            type="button"
            onClick={() => { handleClearChat(); setConfirmClear(false); }}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-red-400/30 bg-red-500/15 text-sm font-semibold text-red-300 focus-visible:outline-2 focus-visible:outline-sage-cyan"
          >
            <Trash2 size={16} aria-hidden="true" />
            Clear
          </button>
          <button
            type="button"
            onClick={() => setConfirmClear(false)}
            className="flex h-12 flex-1 items-center justify-center rounded-2xl border border-sage-border bg-sage-elevated text-sm font-medium text-sage-primary focus-visible:outline-2 focus-visible:outline-sage-cyan"
          >
            إلغاء
          </button>
        </div>
      </SageSheet>

      {/* ── Resource Drawer ── */}
      <AnimatePresence>
        {showResourceDrawer && (
          <ResourceDrawer
            activeResource={activeResource}
            onSelect={(id) => setActiveResource(id)}
            onClose={() => setShowResourceDrawer(false)}
          />
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
