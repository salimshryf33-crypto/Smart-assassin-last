import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, Globe, BookOpen, Type, Bell, Info, Moon, ChevronRight, Check, Database, Key, CheckCircle2, Trash2, AlertTriangle, Lock } from 'lucide-react';
import { useAppStore, Settings } from '../store/useAppStore';
import { useAuth } from '../contexts/AuthContext';
import { saveSettings } from '../lib/firestore';
import PageWrapper from '../components/layout/PageWrapper';
import GlassCard from '../components/ui/GlassCard';
import { toast } from 'sonner';
import { APP_LANGUAGES, useT } from '../lib/i18n';

// ─── Toggle Switch ─────────────────────────────────────────────────────────────

function ToggleSwitch({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      type="button"
      role="switch"
      aria-checked={enabled}
      dir="ltr"
      onClick={() => onChange(!enabled)}
      className="toggle-switch relative block h-7 w-12 flex-shrink-0 overflow-hidden rounded-full transition-colors duration-300"
      data-enabled={enabled}
      style={{
        background: enabled ? 'linear-gradient(135deg, #0090ff, #00c6ff)' : 'rgba(255,255,255,0.1)',
        boxShadow: enabled ? '0 0 12px rgba(0,198,255,0.3)' : 'none',
      }}
    >
      <motion.span
        initial={false}
        animate={{ x: enabled ? 20 : 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        className="toggle-thumb absolute left-1 top-1 block h-5 w-5 rounded-full bg-white"
        style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }}
      />
    </motion.button>
  );
}

// ─── Setting Row ──────────────────────────────────────────────────────────────

function SettingRow({
  icon: Icon,
  iconColor,
  iconBg,
  label,
  description,
  right,
}: {
  icon: typeof Globe;
  iconColor: string;
  iconBg: string;
  label: string;
  description?: string;
  right: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3.5 px-4">
      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: iconBg }}>
        <Icon size={16} style={{ color: iconColor }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white">{label}</p>
        {description && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{description}</p>}
      </div>
      <div className="flex-shrink-0">{right}</div>
    </div>
  );
}

// ─── Delete Account Modal ──────────────────────────────────────────────────────
//
// Three-stage flow:
//   confirm        → shows the permanent-deletion warning + confirm button
//   needs-password → email users whose session expired: shows password input for re-auth
//   error          → unrecoverable error (shown inside the modal, not a separate screen)
//
// Google users never see the needs-password stage — reauthenticateWithPopup
// is called automatically inside deleteAccount() and the popup opens on its own.
//
// ─────────────────────────────────────────────────────────────────────────────

type ModalStage = 'confirm' | 'needs-password';

function DeleteAccountModal({
  onCancel,
  user,
  deleteAccount,
}: {
  onCancel: () => void;
  user: { providerData: { providerId: string }[] } | null;
  deleteAccount: (reauthPassword?: string) => Promise<void>;
}) {
  const [stage, setStage] = useState<ModalStage>('confirm');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');

  const isGoogleUser = user?.providerData[0]?.providerId === 'google.com';

  const attempt = async (reauthPassword?: string) => {
    setLoading(true);
    setError('');
    try {
      await deleteAccount(reauthPassword);
      // onAuthStateChanged in AuthContext resets the store → app navigates to LoginScreen
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/needs-reauth-password') {
        // Email user whose session expired — collect password and retry
        setStage('needs-password');
        setError('');
      } else if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setError('كلمة المرور غير صحيحة. حاول مجدداً.');
      } else if (code === 'auth/too-many-requests') {
        setError('محاولات كثيرة. انتظر قليلاً وحاول مجدداً.');
      } else if (code === 'auth/network-request-failed') {
        setError('خطأ في الشبكة. تحقق من الاتصال وحاول مجدداً.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('أُغلقت نافذة تسجيل الدخول. حاول مجدداً.');
      } else if (code) {
        setError(`فشل الحذف. (${code})`);
      } else {
        setError('فشل الحذف. حاول مجدداً.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => attempt();
  const handlePasswordConfirm = () => {
    if (!password.trim()) { setError('يرجى إدخال كلمة المرور.'); return; }
    attempt(password);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-6"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="w-full max-w-sm rounded-3xl p-6"
        style={{
          background: 'linear-gradient(135deg, #0d1424 0%, #111827 100%)',
          border: '1px solid rgba(248,113,113,0.2)',
          boxShadow: '0 0 40px rgba(248,113,113,0.1)',
        }}
      >
        <div
          className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl mx-auto"
          style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.2)' }}
        >
          <AlertTriangle size={22} className="text-red-400" />
        </div>

        <AnimatePresence mode="wait">
          {stage === 'confirm' ? (
            <motion.div key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-center text-lg font-bold text-white mb-1">حذف الحساب نهائياً</h2>
              <p className="text-center text-xs text-slate-400 mb-5 leading-relaxed">
                سيتم حذف جميع بياناتك نهائياً — البطاقات والنقاط والتقدم الدراسي والمحادثات.
                <span className="text-red-400 font-semibold"> لا يمكن التراجع عن هذه الخطوة.</span>
              </p>
              {isGoogleUser && (
                <p className="text-center text-[10px] text-slate-600 mb-4">
                  ستظهر نافذة Google لتأكيد هويتك إذا انتهت جلستك.
                </p>
              )}
              {error && (
                <div className="mb-4 rounded-xl px-3 py-2.5 text-xs text-red-400"
                  style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
                  {error}
                </div>
              )}
              <div className="flex flex-col gap-2">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={handleConfirm}
                  disabled={loading}
                  className="w-full rounded-2xl py-3.5 text-sm font-bold text-white transition-all"
                  style={{
                    background: loading ? 'rgba(248,113,113,0.1)' : 'linear-gradient(135deg, #dc2626, #b91c1c)',
                    boxShadow: loading ? 'none' : '0 8px 20px rgba(220,38,38,0.3)',
                  }}
                >
                  {loading ? 'جارٍ الحذف...' : 'نعم، احذف حسابي'}
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={onCancel}
                  disabled={loading}
                  className="w-full rounded-2xl py-3.5 text-sm font-semibold text-slate-400"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
                >
                  إلغاء
                </motion.button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="reauth" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-center text-lg font-bold text-white mb-1">تأكيد الهوية</h2>
              <p className="text-center text-xs text-slate-400 mb-4 leading-relaxed">
                لأسباب أمنية، يرجى إدخال كلمة مرورك لتأكيد حذف الحساب.
              </p>
              <div className="relative mb-3">
                <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600" />
                <input
                  type="password"
                  placeholder="كلمة المرور"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handlePasswordConfirm()}
                  autoComplete="current-password"
                  className="w-full rounded-2xl py-3.5 pl-10 pr-4 text-sm text-white placeholder-slate-600 outline-none"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}
                  dir="rtl"
                  autoFocus
                />
              </div>
              {error && (
                <div className="mb-3 rounded-xl px-3 py-2.5 text-xs text-red-400"
                  style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
                  {error}
                </div>
              )}
              <div className="flex flex-col gap-2">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={handlePasswordConfirm}
                  disabled={loading}
                  className="w-full rounded-2xl py-3.5 text-sm font-bold text-white transition-all"
                  style={{
                    background: loading ? 'rgba(248,113,113,0.1)' : 'linear-gradient(135deg, #dc2626, #b91c1c)',
                    boxShadow: loading ? 'none' : '0 8px 20px rgba(220,38,38,0.3)',
                  }}
                >
                  {loading ? 'جارٍ الحذف...' : 'تأكيد الحذف'}
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={onCancel}
                  disabled={loading}
                  className="w-full rounded-2xl py-3.5 text-sm font-semibold text-slate-400"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
                >
                  إلغاء
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const FONT_SIZES = ['small', 'medium', 'large'] as const;
const CURRICULUM_TRACKS = [
  'المنهج السوداني - علمي',
  'المنهج السوداني - أدبي',
  'المنهج المصري - علمي',
  'المنهج المصري - أدبي',
];

export default function SettingsPage() {
  const { settings, updateSettings, updateUserProfile, setPage } = useAppStore();
  const { user, deleteAccount } = useAuth();
  const { t, lang, isRTL } = useT();
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const handleUpdateSettings = (updates: Partial<Settings>) => {
    updateSettings(updates);
    if (user?.uid) {
      saveSettings(user.uid, { ...settings, ...updates }).catch((err) =>
        console.error('[Firestore] Failed to save settings:', err)
      );
    }
  };

  const handleSelectCurriculum = (curriculum: string) => {
    handleUpdateSettings({ curriculum });
    updateUserProfile({ curriculum });
    localStorage.setItem('ssa-curriculum', curriculum);
  };

  const handleToggleNotifications = async (enable: boolean) => {
    if (!enable) {
      handleUpdateSettings({ notifications: false });
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      handleUpdateSettings({ notifications: false });
      toast.error(t('settings.pushUnsupported'));
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      handleUpdateSettings({ notifications: true });
      toast.success('تم تفعيل تذكيرات المذاكرة بنجاح');
    } else {
      handleUpdateSettings({ notifications: false });
      toast.error(t('settings.pushDenied'));
    }
  };

  const notificationsOn =
    settings.notifications &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted';

  return (
    <PageWrapper>
      <AnimatePresence>
        {showDeleteModal && (
          <DeleteAccountModal
            onCancel={() => setShowDeleteModal(false)}
            user={user}
            deleteAccount={deleteAccount}
          />
        )}
      </AnimatePresence>

      <div className="px-5 pt-14 pb-32">
        <div className="mb-6 flex items-center gap-3">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => setPage('home')}
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <ChevronLeft size={18} className={`text-slate-400 ${isRTL ? 'rotate-180' : ''}`} />
          </motion.button>
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-slate-500">{t('settings.eyebrow')}</p>
            <h1 className="text-2xl font-bold text-white">{t('settings.title')}</h1>
          </div>
        </div>

        <div className="space-y-4">
          {/* Appearance */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{t('settings.appearance')}</p>
            <GlassCard className="overflow-hidden divide-y divide-white/[0.04]">
              <SettingRow
                icon={Moon}
                iconColor="#38bdf8"
                iconBg="rgba(56,189,248,0.1)"
                label={t('settings.darkMode')}
                description={t('settings.darkModeDesc')}
                right={
                  <ToggleSwitch
                    enabled={settings.darkMode}
                    onChange={(v) => handleUpdateSettings({ darkMode: v })}
                  />
                }
              />
              <div className="px-4 py-3.5">
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: 'rgba(245,158,11,0.1)' }}>
                    <Type size={16} style={{ color: '#f59e0b' }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-white">{t('settings.fontSize')}</p>
                    <p className="text-[11px] text-slate-500">{t(`settings.font.${settings.fontSize ?? 'medium'}`)}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {FONT_SIZES.map((size) => (
                    <motion.button
                      key={size}
                      whileTap={{ scale: 0.93 }}
                      onClick={() => handleUpdateSettings({ fontSize: size })}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium capitalize transition-all"
                      style={{
                        background: settings.fontSize === size ? 'rgba(245,158,11,0.15)' : 'rgba(255,255,255,0.04)',
                        border: settings.fontSize === size ? '1px solid rgba(245,158,11,0.35)' : '1px solid rgba(255,255,255,0.07)',
                        color: settings.fontSize === size ? '#f59e0b' : '#64748b',
                      }}
                    >
                      {settings.fontSize === size && <Check size={11} />}
                      {t(`settings.font.${size}`)}
                    </motion.button>
                  ))}
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Study */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{t('settings.study')}</p>
            <GlassCard className="overflow-hidden divide-y divide-white/[0.04]">
              <div className="px-4 py-3.5">
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: 'rgba(0,198,255,0.1)' }}>
                    <BookOpen size={16} style={{ color: '#00c6ff' }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-white">{t('settings.curriculum')}</p>
                    <p className="text-[11px] text-slate-500">
                      {CURRICULUM_TRACKS.includes(settings.curriculum) ? settings.curriculum : t('settings.curriculumNone')}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CURRICULUM_TRACKS.map((cur) => (
                    <motion.button
                      key={cur}
                      dir="rtl"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleSelectCurriculum(cur)}
                      aria-pressed={settings.curriculum === cur}
                      className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-medium transition-all text-start"
                      style={{
                        background: settings.curriculum === cur ? 'rgba(0,198,255,0.12)' : 'rgba(255,255,255,0.04)',
                        border: settings.curriculum === cur ? '1px solid rgba(0,198,255,0.3)' : '1px solid rgba(255,255,255,0.06)',
                        color: settings.curriculum === cur ? '#00c6ff' : '#64748b',
                      }}
                    >
                      <span>{cur}</span>
                      {settings.curriculum === cur && <Check size={12} className="flex-shrink-0" />}
                    </motion.button>
                  ))}
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Language */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{t('settings.language')}</p>
            <GlassCard className="overflow-hidden divide-y divide-white/[0.04]">
              {APP_LANGUAGES.map(({ id, label }) => (
                <motion.button
                  key={id}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => handleUpdateSettings({ language: id })}
                  aria-pressed={lang === id}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-start transition-colors duration-200"
                  style={{ background: lang === id ? 'rgba(0,198,255,0.04)' : 'transparent' }}
                >
                  <Globe size={14} className="text-slate-500 flex-shrink-0" />
                  <span className={`flex-1 text-sm ${lang === id ? 'text-white font-medium' : 'text-slate-400'}`}>
                    {label}
                  </span>
                  {lang === id && <Check size={14} className="text-[#00c6ff]" />}
                </motion.button>
              ))}
            </GlassCard>
          </div>

          {/* Notifications */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{t('settings.notifications')}</p>
            <GlassCard className="overflow-hidden divide-y divide-white/[0.04]">
              <SettingRow
                icon={Bell}
                iconColor="#f59e0b"
                iconBg="rgba(245,158,11,0.1)"
                label={t('settings.push')}
                description={t('settings.pushDesc')}
                right={
                  <ToggleSwitch
                    enabled={notificationsOn}
                    onChange={handleToggleNotifications}
                  />
                }
              />
            </GlassCard>
          </div>

          {/* Curriculum manager */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{t('settings.curriculumBooks')}</p>
            <GlassCard className="overflow-hidden divide-y divide-white/[0.04]">
              <motion.button
                whileTap={{ scale: 0.99 }}
                onClick={() => setPage('curriculum-manager')}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-start"
              >
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: 'rgba(0,198,255,0.1)' }}>
                  <Database size={16} style={{ color: '#00c6ff' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white">{t('settings.manageBooks')}</p>
                  <p className="text-[11px] text-slate-500">{t('settings.manageBooksDesc')}</p>
                </div>
                <ChevronRight size={14} className={`text-slate-600 flex-shrink-0 ${isRTL ? 'rotate-180' : ''}`} />
              </motion.button>
            </GlassCard>
          </div>

          {/* AI Integration */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{t('settings.ai')}</p>
            <GlassCard className="overflow-hidden divide-y divide-white/[0.04]">
              <div className="flex items-center gap-3 px-4 py-3.5">
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: 'rgba(245,158,11,0.1)' }}>
                  <Key size={16} style={{ color: '#f59e0b' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white">Gemini AI</p>
                  <p className="text-[11px] text-slate-500">{t('settings.aiDesc')}</p>
                </div>
                <CheckCircle2 size={16} className="text-emerald-400" />
              </div>
            </GlassCard>
          </div>

          {/* About */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{t('settings.about')}</p>
            <GlassCard className="overflow-hidden divide-y divide-white/[0.04]">
              <SettingRow
                icon={Info}
                iconColor="#64748b"
                iconBg="rgba(100,116,139,0.1)"
                label="Smart Study Assistant"
                description={t('settings.version')}
                right={<ChevronRight size={14} className={`text-slate-600 ${isRTL ? 'rotate-180' : ''}`} />}
              />
            </GlassCard>
          </div>

          {/* Danger Zone */}
          <div>
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-red-500/70">{t('settings.danger')}</p>
            <GlassCard
              className="overflow-hidden"
              style={{ border: '1px solid rgba(248,113,113,0.15)' } as React.CSSProperties}
            >
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowDeleteModal(true)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-start"
              >
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: 'rgba(248,113,113,0.1)' }}>
                  <Trash2 size={16} className="text-red-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-red-400">{t('settings.deleteAccount')}</p>
                  <p className="text-[11px] text-slate-500">{t('settings.deleteAccountDesc')}</p>
                </div>
              </motion.button>
            </GlassCard>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
