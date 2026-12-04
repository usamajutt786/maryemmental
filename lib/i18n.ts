import { Language } from './types';

export interface Translations {
  demoMode: string;
  resetDemo: string;
  nav: {
    start: string;
    dashboard: string;
    myLibrary: string;
    stage1: string;
    stage2: string;
    stage3: string;
    tendersGroup: string;
    tendersList: string;
    conceptStudio: string;
    layoutExport: string;
    accountGroup: string;
    accountSettings: string;
    aiOps: string;
    howAiWorks: string;
    roadmap: string;
    winmentGroup: string;
    winmentAdmin: string;
    publicLanding: string;
  };
  kpi: {
    activeTenders: string;
    awaitingApproval: string;
    openQuestions: string;
    matchingTenders: string;
  };
  stages: {
    s1: string;
    s2: string;
    s3: string;
    s4: string;
    s5: string;
  };
  studioSteps: {
    step1: string;
    step2: string;
    step3: string;
    step4: string;
    step5: string;
    step6: string;
  };
  actions: {
    save: string;
    cancel: string;
    approve: string;
    reject: string;
    export: string;
    upload: string;
    download: string;
    retry: string;
    close: string;
    help: string;
    feedback: string;
    inbox: string;
    tour: string;
    checklist: string;
    signOut: string;
    signIn: string;
  };
  labels: {
    personaSwitcher: string;
    companyContext: string;
    demoClock: string;
    readOnlyBanner: string;
    aiFallbackBanner: string;
    noAccessTitle: string;
    noAccessDesc: string;
    crossTenantTitle: string;
    crossTenantDesc: string;
    backToDashboard: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  de: {
    demoMode: 'Demo-Modus (lokal)',
    resetDemo: 'Demo zurücksetzen',
    nav: {
      start: 'Start',
      dashboard: 'Übersicht',
      myLibrary: 'Meine Bibliothek',
      stage1: '1. Onboarding & Daten',
      stage2: '2. Analyse & Optimierung',
      stage3: '3. Konzeptbibliothek',
      tendersGroup: 'Ausschreibungen',
      tendersList: 'Ausschreibungsliste',
      conceptStudio: 'Konzept-Studio (6 Schritte)',
      layoutExport: 'Layout & Abgabe',
      accountGroup: 'Konto',
      accountSettings: 'Konto, Team & Datenschutz',
      aiOps: 'KI-Agenten & Protokoll',
      howAiWorks: 'So funktioniert die KI',
      roadmap: 'Ausblick & Module',
      winmentGroup: 'WINMENT Betrieb',
      winmentAdmin: 'WINMENT Admin & Finanzen',
      publicLanding: 'Öffentliche Startseite',
    },
    kpi: {
      activeTenders: 'Aktive Ausschreibungen',
      awaitingApproval: 'Warten auf Freigabe',
      openQuestions: 'Offene Bieterfragen',
      matchingTenders: 'Passende Ausschreibungen',
    },
    stages: {
      s1: 'Stufe 1 · Onboarding & Datensammlung',
      s2: 'Stufe 2 · Analyse & Optimierung',
      s3: 'Stufe 3 · Konzeptbibliothek',
      s4: 'Stufe 4 · Ausschreibung & Konzept-Studio',
      s5: 'Stufe 5 · Prüfung, Layout & Abgabe',
    },
    studioSteps: {
      step1: '1. Unterlagen',
      step2: '2. Analyse',
      step3: '3. Konzept',
      step4: '4. Prüfung',
      step5: '5. Layout',
      step6: '6. Übersetzung & Export',
    },
    actions: {
      save: 'Speichern',
      cancel: 'Abbrechen',
      approve: 'Freigeben',
      reject: 'Ablehnen',
      export: 'Exportieren',
      upload: 'Hochladen',
      download: 'Herunterladen',
      retry: 'Erneut versuchen',
      close: 'Schließen',
      help: 'KI-Hilfe',
      feedback: 'Feedback',
      inbox: 'Demo-Postfach',
      tour: 'Technischer Demo-Rundgang',
      checklist: '12-Punkte-Prüfpfad',
      signOut: 'Abmelden',
      signIn: 'Anmelden',
    },
    labels: {
      personaSwitcher: 'Demo-Rolle wechseln',
      companyContext: 'Mandant',
      demoClock: 'Demo-Datum',
      readOnlyBanner: 'Nur-Lese-Zugriff: Änderungen, Freigaben und Exporte sind für diese Rolle gesperrt.',
      aiFallbackBanner: 'Simulierte KI deaktiviert: Regelbasierter Fallback ist aktiv.',
      noAccessTitle: 'Kein Mandantenzugriff freigegeben',
      noAccessDesc: 'Ein Unternehmens-Admin muss den WINMENT-Datenzugriff im Bereich Konto erst freigeben.',
      crossTenantTitle: '404 — Datensatz nicht gefunden',
      crossTenantDesc: 'Dieser direkte Link verweist auf einen anderen Mandanten. Mandantenübergreifender Zugriff ist gesperrt.',
      backToDashboard: 'Zurück zur Übersicht',
    },
  },
  en: {
    demoMode: 'Demo Mode (local)',
    resetDemo: 'Reset Demo',
    nav: {
      start: 'Home',
      dashboard: 'Dashboard',
      myLibrary: 'My Library',
      stage1: '1. Onboarding & Data',
      stage2: '2. Analysis & Optimization',
      stage3: '3. Concept Library',
      tendersGroup: 'Tenders',
      tendersList: 'Tender List',
      conceptStudio: 'Concept Studio (6 Steps)',
      layoutExport: 'Layout & Submission',
      accountGroup: 'Account',
      accountSettings: 'Account, Team & Privacy',
      aiOps: 'AI Agents & Job Log',
      howAiWorks: 'How AI Works',
      roadmap: 'Roadmap & Previews',
      winmentGroup: 'WINMENT Ops',
      winmentAdmin: 'WINMENT Admin & Billing',
      publicLanding: 'Public Landing Page',
    },
    kpi: {
      activeTenders: 'Active Tenders',
      awaitingApproval: 'Awaiting Approval',
      openQuestions: 'Open Questions',
      matchingTenders: 'Matching Tenders',
    },
    stages: {
      s1: 'Stage 1 · Onboarding & Data Collection',
      s2: 'Stage 2 · Analysis & Optimization',
      s3: 'Stage 3 · Concept Library',
      s4: 'Stage 4 · Tender & Concept Studio',
      s5: 'Stage 5 · Review, Layout & Submission',
    },
    studioSteps: {
      step1: '1. Documents',
      step2: '2. Analysis',
      step3: '3. Concept',
      step4: '4. Review',
      step5: '5. Layout',
      step6: '6. Translation & Export',
    },
    actions: {
      save: 'Save',
      cancel: 'Cancel',
      approve: 'Approve',
      reject: 'Reject',
      export: 'Export',
      upload: 'Upload',
      download: 'Download',
      retry: 'Retry',
      close: 'Close',
      help: 'AI Guide',
      feedback: 'Feedback',
      inbox: 'Demo Inbox',
      tour: 'Technical Demo Tour',
      checklist: '12-Point Walkthrough',
      signOut: 'Sign Out',
      signIn: 'Sign In',
    },
    labels: {
      personaSwitcher: 'Switch Demo Persona',
      companyContext: 'Tenant',
      demoClock: 'Demo Date',
      readOnlyBanner: 'Read-only access: edits, approvals, and exports are disabled for this role.',
      aiFallbackBanner: 'Simulated AI disabled: rule-based fallback mode is active.',
      noAccessTitle: 'Company Workspace Access Not Granted',
      noAccessDesc: 'A company admin must grant WINMENT support access in Account settings first.',
      crossTenantTitle: '404 — Record Not Found',
      crossTenantDesc: 'This direct link points to another company tenant. Cross-tenant access is blocked.',
      backToDashboard: 'Back to Dashboard',
    },
  },
  ru: {
    demoMode: 'Демо-режим (локально)',
    resetDemo: 'Сбросить демо',
    nav: {
      start: 'Главная',
      dashboard: 'Обзор',
      myLibrary: 'Моя библиотека',
      stage1: '1. Онбординг и данные',
      stage2: '2. Анализ и оптимизация',
      stage3: '3. Библиотека концепций',
      tendersGroup: 'Тендеры',
      tendersList: 'Список тендеров',
      conceptStudio: 'Студия концепций (6 шагов)',
      layoutExport: 'Макет и подача',
      accountGroup: 'Аккаунт',
      accountSettings: 'Аккаунт, команда и данные',
      aiOps: 'ИИ-агенты и журнал',
      howAiWorks: 'Как работает ИИ',
      roadmap: 'Будущие модули',
      winmentGroup: 'Операции WINMENT',
      winmentAdmin: 'WINMENT Админ и биллинг',
      publicLanding: 'Публичная страница',
    },
    kpi: {
      activeTenders: 'Активные тендеры',
      awaitingApproval: 'Ожидают согласования',
      openQuestions: 'Открытые вопросы',
      matchingTenders: 'Подходящие тендеры',
    },
    stages: {
      s1: 'Этап 1 · Онбординг и сбор данных',
      s2: 'Этап 2 · Анализ и оптимизация',
      s3: 'Этап 3 · Библиотека концепций',
      s4: 'Этап 4 · Тендер и студия концепций',
      s5: 'Этап 5 · Проверка, макет и подача',
    },
    studioSteps: {
      step1: '1. Документы',
      step2: '2. Анализ',
      step3: '3. Концепция',
      step4: '4. Проверка',
      step5: '5. Макет',
      step6: '6. Перевод и экспорт',
    },
    actions: {
      save: 'Сохранить',
      cancel: 'Отмена',
      approve: 'Утвердить',
      reject: 'Отклонить',
      export: 'Экспорт',
      upload: 'Загрузить',
      download: 'Скачать',
      retry: 'Повторить',
      close: 'Закрыть',
      help: 'ИИ-помощник',
      feedback: 'Отзыв',
      inbox: 'Демо-почта',
      tour: 'Технический демо-тур',
      checklist: 'Чек-лист проверки (12)',
      signOut: 'Выйти',
      signIn: 'Войти',
    },
    labels: {
      personaSwitcher: 'Сменить демо-роль',
      companyContext: 'Компания',
      demoClock: 'Демо-дата',
      readOnlyBanner: 'Режим только для чтения: редактирование и утверждение отключены.',
      aiFallbackBanner: 'Симуляция ИИ отключена: работает режим правил (Fallback).',
      noAccessTitle: 'Доступ к компании не предоставлен',
      noAccessDesc: 'Администратор компании должен открыть доступ для WINMENT в настройках аккаунта.',
      crossTenantTitle: '404 — Запись не найдена',
      crossTenantDesc: 'Прямая ссылка относится к другой компании. Межклиентский доступ заблокирован.',
      backToDashboard: 'На главную',
    },
  },
  ua: {
    demoMode: 'Демо-режим (локально)',
    resetDemo: 'Скинути демо',
    nav: {
      start: 'Старт',
      dashboard: 'Огляд',
      myLibrary: 'Моя бібліотека',
      stage1: '1. Онбординг і дані',
      stage2: '2. Аналіз і оптимізація',
      stage3: '3. Бібліотека концепцій',
      tendersGroup: 'Тендери',
      tendersList: 'Список тендерів',
      conceptStudio: 'Студія концепцій (6 кроків)',
      layoutExport: 'Макет і подача',
      accountGroup: 'Обліковий запис',
      accountSettings: 'Акаунт, команда і дані',
      aiOps: 'ШІ-агенти та журнал',
      howAiWorks: 'Як працює ШІ',
      roadmap: 'Майбутні модулі',
      winmentGroup: 'Операції WINMENT',
      winmentAdmin: 'WINMENT Адмін і фінанси',
      publicLanding: 'Публічна сторінка',
    },
    kpi: {
      activeTenders: 'Активні тендери',
      awaitingApproval: 'Очікують затвердження',
      openQuestions: 'Відкриті питання',
      matchingTenders: 'Відповідні тендери',
    },
    stages: {
      s1: 'Етап 1 · Онбординг і збір даних',
      s2: 'Етап 2 · Аналіз і оптимізація',
      s3: 'Етап 3 · Бібліотека концепцій',
      s4: 'Етап 4 · Тендер і студія концепцій',
      s5: 'Етап 5 · Перевірка, макет і подача',
    },
    studioSteps: {
      step1: '1. Документи',
      step2: '2. Аналіз',
      step3: '3. Концепція',
      step4: '4. Перевірка',
      step5: '5. Макет',
      step6: '6. Переклад і експорт',
    },
    actions: {
      save: 'Зберегти',
      cancel: 'Скасувати',
      approve: 'Затвердити',
      reject: 'Відхилити',
      export: 'Експорт',
      upload: 'Завантажити',
      download: 'Завантажити файл',
      retry: 'Повторити',
      close: 'Закрити',
      help: 'ШІ-гід',
      feedback: 'Відгук',
      inbox: 'Демо-пошта',
      tour: 'Технічний демо-тур',
      checklist: 'Чек-лист перевірки (12)',
      signOut: 'Вийти',
      signIn: 'Увійти',
    },
    labels: {
      personaSwitcher: 'Змінити демо-роль',
      companyContext: 'Компанія',
      demoClock: 'Демо-дата',
      readOnlyBanner: 'Режим лише для читання: редагування та затвердження вимкнено.',
      aiFallbackBanner: 'Симуляцію ШІ вимкнено: активний режим правил (Fallback).',
      noAccessTitle: 'Доступ до компанії не надано',
      noAccessDesc: 'Адміністратор компанії має надати доступ WINMENT у налаштуваннях акаунту.',
      crossTenantTitle: '404 — Запис не знайдено',
      crossTenantDesc: 'Пряме посилання веде до іншої компанії. Міжклієнтський доступ заблоковано.',
      backToDashboard: 'До огляду',
    },
  },
};

export function t(lang: Language): Translations {
  return TRANSLATIONS[lang] || TRANSLATIONS.de;
}
