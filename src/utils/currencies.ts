export type CurrencyCode =
  | 'INR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'AED'
  | 'THB'
  | 'SGD'
  | 'AUD'
  | 'CAD'
  | 'CHF'
  | 'CNY'
  | 'KRW'
  | 'MYR';

export interface CurrencyOption {
  code: CurrencyCode;
  label: string;
  symbol: string;
  locale: string;
  /**
   * Fixed illustrative placeholder multiplier used strictly to display sample demo
   * planning tiers in a readable scale. These are NOT live exchange rates and are
   * never presented as exchange rates or real pricing.
   */
  demoScale: number;
}

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'INR', label: 'Indian Rupee', symbol: '₹', locale: 'en-IN', demoScale: 80 },
  { code: 'USD', label: 'US Dollar', symbol: '$', locale: 'en-US', demoScale: 1 },
  { code: 'EUR', label: 'Euro', symbol: '€', locale: 'en-IE', demoScale: 1 },
  { code: 'GBP', label: 'British Pound', symbol: '£', locale: 'en-GB', demoScale: 1 },
  { code: 'JPY', label: 'Japanese Yen', symbol: '¥', locale: 'ja-JP', demoScale: 150 },
  { code: 'AED', label: 'UAE Dirham', symbol: 'AED', locale: 'en-AE', demoScale: 4 },
  { code: 'THB', label: 'Thai Baht', symbol: '฿', locale: 'th-TH', demoScale: 35 },
  { code: 'SGD', label: 'Singapore Dollar', symbol: 'S$', locale: 'en-SG', demoScale: 1 },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$', locale: 'en-AU', demoScale: 1.5 },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'C$', locale: 'en-CA', demoScale: 1.5 },
  { code: 'CHF', label: 'Swiss Franc', symbol: 'CHF', locale: 'de-CH', demoScale: 1 },
  { code: 'CNY', label: 'Chinese Yuan', symbol: '¥', locale: 'zh-CN', demoScale: 7 },
  { code: 'KRW', label: 'South Korean Won', symbol: '₩', locale: 'ko-KR', demoScale: 1300 },
  { code: 'MYR', label: 'Malaysian Ringgit', symbol: 'RM', locale: 'ms-MY', demoScale: 4.5 },
];

export const DEFAULT_CURRENCY: CurrencyCode = 'INR';

const CURRENCY_CODE_SET = new Set<string>(CURRENCY_OPTIONS.map((c) => c.code));

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && CURRENCY_CODE_SET.has(value);
}

export function getCurrencyOption(code?: string): CurrencyOption {
  const match = CURRENCY_OPTIONS.find((item) => item.code === code);
  return match ?? CURRENCY_OPTIONS[0];
}

/**
 * Formats an amount in the requested currency using Intl.NumberFormat.
 * Never performs currency conversion.
 */
export function formatCurrency(amount: string | number, code: CurrencyCode = DEFAULT_CURRENCY): string {
  const num = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 'Not specified';
  const opt = getCurrencyOption(code);
  try {
    return new Intl.NumberFormat(opt.locale, {
      style: 'currency',
      currency: opt.code,
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `${opt.code} ${Math.round(num).toLocaleString('en-US')}`;
  }
}

/**
 * PDF-safe currency formatting using ASCII ISO code so standard PDF fonts never render
 * missing glyph boxes for symbols like ₹, ₩, or ฿.
 */
export function formatCurrencyAscii(amount: string | number, code: CurrencyCode = DEFAULT_CURRENCY): string {
  const num = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 'Not specified';
  const opt = getCurrencyOption(code);
  return `${opt.code} ${Math.round(num).toLocaleString(opt.code === 'INR' ? 'en-IN' : 'en-US')}`;
}

export const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'de', label: 'German (Deutsch)' },
  { code: 'pt', label: 'Portuguese (Português)' },
  { code: 'ja', label: 'Japanese (日本語)' },
  { code: 'zh', label: 'Chinese (简体中文)' },
  { code: 'ko', label: 'Korean (한국어)' },
  { code: 'ar', label: 'Arabic (العربية)' },
  { code: 'th', label: 'Thai (ไทย)' },
  { code: 'ms', label: 'Malay (Bahasa Melayu)' },
] as const;

export const REGION_OPTIONS = [
  'India',
  'United States',
  'United Kingdom',
  'European Union',
  'United Arab Emirates',
  'Singapore',
  'Australia',
  'Canada',
  'Japan',
  'Thailand',
  'Switzerland',
  'China',
  'South Korea',
  'Malaysia',
  'Global / Other',
] as const;

export const TIMEZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: 'India Standard Time (Asia/Kolkata)' },
  { value: 'UTC', label: 'Coordinated Universal Time (UTC)' },
  { value: 'Europe/London', label: 'London (Europe/London)' },
  { value: 'Europe/Lisbon', label: 'Lisbon (Europe/Lisbon)' },
  { value: 'Europe/Paris', label: 'Paris / Berlin (Europe/Paris)' },
  { value: 'Europe/Zurich', label: 'Zurich (Europe/Zurich)' },
  { value: 'Asia/Dubai', label: 'Dubai (Asia/Dubai)' },
  { value: 'Asia/Bangkok', label: 'Bangkok (Asia/Bangkok)' },
  { value: 'Asia/Singapore', label: 'Singapore (Asia/Singapore)' },
  { value: 'Asia/Kuala_Lumpur', label: 'Kuala Lumpur (Asia/Kuala_Lumpur)' },
  { value: 'Asia/Shanghai', label: 'Shanghai (Asia/Shanghai)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (Asia/Tokyo)' },
  { value: 'Asia/Seoul', label: 'Seoul (Asia/Seoul)' },
  { value: 'Australia/Sydney', label: 'Sydney (Australia/Sydney)' },
  { value: 'America/New_York', label: 'New York (America/New_York)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (America/Los_Angeles)' },
  { value: 'America/Toronto', label: 'Toronto (America/Toronto)' },
] as const;
