import { useAppStore } from '../store/useAppStore';

export type AppLanguage = 'Arabic' | 'English';

export const APP_LANGUAGES: { id: AppLanguage; label: string }[] = [
  { id: 'Arabic', label: 'العربية' },
  { id: 'English', label: 'English' },
];

// Older builds stored Spanish/French/etc. — anything unsupported falls back to Arabic.
export function normalizeLanguage(lang: string | undefined): AppLanguage {
  return lang === 'English' ? 'English' : 'Arabic';
}

const STRINGS = {
  Arabic: {
    'nav.home': 'الرئيسية',
    'nav.flashcards': 'البطاقات',
    'nav.exams': 'الامتحانات',
    'nav.chat': 'المساعد',
    'nav.profile': 'الملف',

    'settings.eyebrow': 'التفضيلات',
    'settings.title': 'الإعدادات',
    'settings.appearance': 'المظهر',
    'settings.darkMode': 'الوضع الداكن',
    'settings.darkModeDesc': 'سمة داكنة مريحة للعين',
    'settings.fontSize': 'حجم الخط',
    'settings.font.small': 'صغير',
    'settings.font.medium': 'متوسط',
    'settings.font.large': 'كبير',
    'settings.study': 'الدراسة',
    'settings.curriculum': 'المنهج',
    'settings.curriculumNone': 'لم يتم الاختيار',
    'settings.language': 'اللغة',
    'settings.notifications': 'الإشعارات',
    'settings.push': 'الإشعارات الفورية',
    'settings.pushDesc': 'تذكيرات المذاكرة والتنبيهات',
    'settings.pushEnabled': 'تم تفعيل تذكيرات المذاكرة بنجاح',
    'settings.pushDenied': 'تم رفض الإشعارات. يرجى تفعيلها من إعدادات المتصفح.',
    'settings.pushUnsupported': 'متصفحك لا يدعم الإشعارات.',
    'settings.curriculumBooks': 'المنهج الدراسي',
    'settings.manageBooks': 'إدارة كتب المنهج',
    'settings.manageBooksDesc': 'ارفع PDF الكتب لتفعيل التدريس المبني على المنهج',
    'settings.ai': 'الذكاء الاصطناعي',
    'settings.aiDesc': 'مفعّل عبر الخادم',
    'settings.about': 'حول التطبيق',
    'settings.version': 'الإصدار 1.0.0',
    'settings.danger': 'منطقة الخطر',
    'settings.deleteAccount': 'حذف الحساب',
    'settings.deleteAccountDesc': 'حذف نهائي لجميع البيانات',
  },
  English: {
    'nav.home': 'Home',
    'nav.flashcards': 'Cards',
    'nav.exams': 'Exams',
    'nav.chat': 'Assistant',
    'nav.profile': 'Profile',

    'settings.eyebrow': 'Preferences',
    'settings.title': 'Settings',
    'settings.appearance': 'Appearance',
    'settings.darkMode': 'Dark Mode',
    'settings.darkModeDesc': 'Easy-on-the-eyes dark theme',
    'settings.fontSize': 'Font Size',
    'settings.font.small': 'Small',
    'settings.font.medium': 'Medium',
    'settings.font.large': 'Large',
    'settings.study': 'Study',
    'settings.curriculum': 'Curriculum',
    'settings.curriculumNone': 'Not selected',
    'settings.language': 'Language',
    'settings.notifications': 'Notifications',
    'settings.push': 'Push Notifications',
    'settings.pushDesc': 'Study reminders and alerts',
    'settings.pushEnabled': 'Study reminders enabled successfully',
    'settings.pushDenied': 'Notifications were blocked. Please enable them in your browser settings.',
    'settings.pushUnsupported': 'Your browser does not support notifications.',
    'settings.curriculumBooks': 'Curriculum Books',
    'settings.manageBooks': 'Manage curriculum books',
    'settings.manageBooksDesc': 'Upload textbook PDFs to enable curriculum-based tutoring',
    'settings.ai': 'AI Integration',
    'settings.aiDesc': 'Enabled via server',
    'settings.about': 'About',
    'settings.version': 'Version 1.0.0',
    'settings.danger': 'Danger Zone',
    'settings.deleteAccount': 'Delete account',
    'settings.deleteAccountDesc': 'Permanently delete all data',
  },
} as const;

export type TranslationKey = keyof (typeof STRINGS)['Arabic'];

export function translate(lang: AppLanguage, key: TranslationKey): string {
  return STRINGS[lang][key];
}

export function useT() {
  const lang = normalizeLanguage(useAppStore((s) => s.settings.language));
  return {
    lang,
    isRTL: lang === 'Arabic',
    t: (key: TranslationKey) => translate(lang, key),
  };
}
