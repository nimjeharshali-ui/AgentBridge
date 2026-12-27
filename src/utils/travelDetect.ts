import type { BudgetTier, TaskCategoryOption } from '../types/agentBridge';
import {
  DEFAULT_CURRENCY,
  formatCurrency,
  getCurrencyOption,
  type CurrencyCode,
} from './currencies';

export interface BudgetTierOption {
  id: Exclude<BudgetTier, 'custom'>;
  label: string;
  dailyPerPersonBase: number;
  summary: string;
}

export const DEMO_BUDGET_TIERS: BudgetTierOption[] = [
  {
    id: 'economy',
    label: 'Economy',
    dailyPerPersonBase: 80,
    summary: 'Hostels or simple stays, public transit, casual meals.',
  },
  {
    id: 'standard',
    label: 'Standard',
    dailyPerPersonBase: 165,
    summary: 'Comfortable hotels, express trains or economy flights.',
  },
  {
    id: 'premium',
    label: 'Premium',
    dailyPerPersonBase: 320,
    summary: 'Boutique or upscale stays, flexible routes, curated dining.',
  },
];

export const TRANSPORT_OPTIONS = [
  'Any',
  'Flight',
  'Train',
  'Bus',
  'Car / Road trip',
];

export const ACCOMMODATION_OPTIONS = [
  'No preference',
  'Hotel',
  'Boutique stay',
  'Guesthouse / B&B',
  'Apartment / Rental',
  'Hostel',
];

export const TRAVEL_INTEREST_OPTIONS = [
  'Culture & history',
  'Food & cafés',
  'Nature & walks',
  'Relaxed pace',
  'Local markets',
  'Shopping',
  'Family-friendly',
  'Photography',
];

const TRAVEL_REGEX =
  /\b(trip|travel|travelling|traveling|vacation|holiday|getaway|itinerary|tour|honeymoon|backpacking|road\s*trip|cruise|flight|flights|train|trains|hotel|hotels|hostel|stay|stays|accommodation|visit|visiting|weekend\s+in|days?\s+in|nights?\s+in|lisbon|tokyo|kyoto|paris|rome|london|barcelona|amsterdam|goa|jaipur|mumbai|delhi|bali|dubai|new\s+york|singapore|bangkok|zurich|vienna|prague)\b/i;

export function isTravelTask(prompt: string, category: TaskCategoryOption): boolean {
  if (category === 'Travel') return true;
  if (category !== 'Auto') return false;
  return TRAVEL_REGEX.test(prompt.trim());
}

export function extractDestinationHint(prompt: string): string {
  const match = prompt.match(
    /\b(?:trip|travel|holiday|vacation|getaway|flight|train|hotel|hotels|stay|visit|visiting|tour|to|in)\s+(?:to\s+|in\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/
  );
  if (!match) return '';
  const candidate = match[1].trim();
  const ignore = new Set([
    'Plan',
    'Book',
    'Find',
    'Help',
    'Need',
    'With',
    'The',
    'My',
    'Our',
    'For',
    'This',
    'Next',
  ]);
  if (ignore.has(candidate)) return '';
  return candidate;
}

export function getTripDuration(
  departureDate: string,
  returnDate: string
): { days: number; nights: number } | null {
  if (!departureDate || !returnDate) return null;
  const start = new Date(`${departureDate}T00:00:00`);
  const end = new Date(`${returnDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return null;
  const nights = Math.round(diffMs / (1000 * 60 * 60 * 24));
  return { nights, days: nights + 1 };
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return 'Not specified';
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatUsd(amount: string | number): string {
  return formatCurrency(amount, 'USD');
}

function roundDemoAmount(raw: number): number {
  if (raw >= 100000) return Math.round(raw / 1000) * 1000;
  if (raw >= 10000) return Math.round(raw / 500) * 500;
  if (raw >= 1000) return Math.round(raw / 50) * 50;
  return Math.round(raw / 5) * 5;
}

/**
 * Returns fixed illustrative placeholder amounts scaled for readability in the
 * selected currency. Never represents live exchange rates or real market prices.
 */
export function estimateBudgetForTier(
  tierId: Exclude<BudgetTier, 'custom'>,
  travellers: number,
  departureDate: string,
  returnDate: string,
  currency: CurrencyCode = DEFAULT_CURRENCY
): { total: number; perPerson: number; daysUsed: number } {
  const tier = DEMO_BUDGET_TIERS.find((t) => t.id === tierId) ?? DEMO_BUDGET_TIERS[1];
  const currencyOpt = getCurrencyOption(currency);
  const duration = getTripDuration(departureDate, returnDate);
  const daysUsed = duration ? Math.max(1, duration.days) : 4;
  const safeTravellers = Math.max(1, Math.min(20, travellers || 1));
  const perPerson = roundDemoAmount(tier.dailyPerPersonBase * currencyOpt.demoScale * daysUsed);
  return {
    perPerson,
    total: perPerson * safeTravellers,
    daysUsed,
  };
}
