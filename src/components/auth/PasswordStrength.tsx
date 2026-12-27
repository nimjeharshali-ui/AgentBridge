import { Check } from 'lucide-react';

export interface PasswordChecks {
  length: boolean;
  caseMix: boolean;
  number: boolean;
  symbol: boolean;
}

export function evaluatePassword(password: string): {
  score: number;
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: PasswordChecks;
} {
  const checks: PasswordChecks = {
    length: password.length >= 8,
    caseMix: /[a-z]/.test(password) && /[A-Z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };

  const score = [checks.length, checks.caseMix, checks.number, checks.symbol].filter(
    Boolean
  ).length;

  const label =
    score <= 1 ? 'Weak' : score === 2 ? 'Fair' : score === 3 ? 'Good' : 'Strong';

  return { score, label, checks };
}

export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;

  const { score, label, checks } = evaluatePassword(password);
  const barColors = [
    'bg-[#8C4D4D]',
    'bg-[#9A7A44]',
    'bg-[#5B8768]',
    'bg-[#244D3A]',
  ];
  const activeColor = barColors[Math.max(0, score - 1)];

  const rules = [
    { key: 'length', ok: checks.length, text: 'At least 8 characters' },
    { key: 'caseMix', ok: checks.caseMix, text: 'Uppercase & lowercase letters' },
    { key: 'number', ok: checks.number, text: 'At least one number' },
    { key: 'symbol', ok: checks.symbol, text: 'At least one symbol' },
  ];

  return (
    <div className="mt-2.5 space-y-2.5" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((segment) => (
            <span
              key={segment}
              className={`h-1.5 rounded-full transition-colors ${
                segment <= score ? activeColor : 'bg-[#E3EAE0]'
              }`}
            />
          ))}
        </div>
        <span className="text-[12px] font-medium text-[#496054] shrink-0">{label}</span>
      </div>

      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {rules.map((rule) => (
          <li
            key={rule.key}
            className={`flex items-center gap-1.5 text-[12px] ${
              rule.ok ? 'text-[#244D3A]' : 'text-[#687D72]'
            }`}
          >
            <Check
              className={`h-3.5 w-3.5 shrink-0 ${
                rule.ok ? 'opacity-100' : 'opacity-30'
              }`}
              strokeWidth={2}
            />
            <span>{rule.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
