export type AppLang = 'en' | 'gu';

export const NAV_LABELS: Record<string, { en: string; gu: string }> = {
  '/': { en: 'Ledger & Overview', gu: 'ખાતાવહી અને વિગત' },
  '/clients': { en: 'Clients & Projects', gu: 'ક્લાયન્ટ અને પ્રોજેક્ટ' },
  '/analytics': { en: 'Analytics & P&L', gu: 'નફો-નુકસાન રિપોર્ટ' },
  '/reminders': { en: 'Reminders', gu: 'રિમાઇન્ડર' },
  '/teams': { en: 'Teams & People', gu: 'ટીમ અને સ્ટાફ' },
  '/settings/fields': { en: 'Custom Data Types', gu: 'કસ્ટમ ફીલ્ડ્સ' },
  '/settings/store': { en: 'Store Profile', gu: 'સ્ટોર પ્રોફાઇલ' },
};

export const SHORT_LABELS: Record<string, { en: string; gu: string }> = {
  '/': { en: 'Ledger', gu: 'ખાતાવહી' },
  '/clients': { en: 'Projects', gu: 'પ્રોજેક્ટ' },
  '/analytics': { en: 'P&L', gu: 'નફો' },
  '/reminders': { en: 'Alerts', gu: 'એલર્ટ' },
};

export const QUICK_HELP_TIPS: Array<{ titleEn: string; titleGu: string; bodyEn: string; bodyGu: string }> = [
  {
    titleEn: 'Credit vs Debit Entries',
    titleGu: 'જમા (Credit) અને ઉધાર (Debit)',
    bodyEn: 'Use CREDIT when a client pays you, and DEBIT for petrol, food, salaries, meetings, or office overhead.',
    bodyGu: 'ક્લાયન્ટ તરફથી પૈસા આવે ત્યારે CREDIT અને પેટ્રોલ, જમવાનું, પગાર કે ઓફિસ ખર્ચ માટે DEBIT ઉમેરો.',
  },
  {
    titleEn: 'People Cost & Petty Cash',
    titleGu: 'સ્ટાફ ખર્ચ અને પેટી કેશ',
    bodyEn: 'Allocate staff salary % per project in Clients & Projects, and track cash advances in Teams & People.',
    bodyGu: 'પ્રોજેક્ટ મુજબ સ્ટાફના પગારનો ભાગ Clients & Projects માં અને એડવાન્સ રોકડ Teams & People માં મેનેજ કરો.',
  },
  {
    titleEn: 'Keyboard Shortcuts',
    titleGu: 'કીબોર્ડ શોર્ટકટ',
    bodyEn: 'Press Ctrl+K for Quick Search, or Alt+L (Ledger), Alt+P (Projects), Alt+A (P&L), Alt+R (Reminders).',
    bodyGu: 'ઝડપી શોધ માટે Ctrl+K દબાવો અથવા Alt+L, Alt+P, Alt+A, Alt+R વાપરો.',
  },
];
