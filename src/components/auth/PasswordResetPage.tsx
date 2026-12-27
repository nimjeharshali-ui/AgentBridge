import { ArrowLeft, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { setPasswordFromRecovery } from '../../services/authService';
import type { AppRoute } from '../../types/agentBridge';
import { AuthLayout } from './AuthLayout';
import { evaluatePassword } from './PasswordStrength';

interface PasswordResetPageProps {
  onNavigateRoute: (route: AppRoute) => void;
}

export function PasswordResetPage({ onNavigateRoute }: PasswordResetPageProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const { score, checks } = evaluatePassword(password);
    if (!checks.length || score < 3) {
      setError('Choose a stronger password with uppercase, lowercase, and a number or symbol.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const result = await setPasswordFromRecovery(password);
      setPassword('');
      setConfirmPassword('');
      if (result.ok) setNotice(result.message);
      else setError(result.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Choose a new password."
      subtitle="Set a new password using your Supabase recovery link."
      onNavigateRoute={onNavigateRoute}
      footer={
        <button
          type="button"
          onClick={() => onNavigateRoute('login')}
          className="inline-flex items-center gap-1.5 font-semibold text-[#244D3A] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Login
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reset-new-password" className="block text-[13px] font-medium text-[#172B22]">
            New password
          </label>
          <input
            id="reset-new-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3.5 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="reset-confirm-password" className="block text-[13px] font-medium text-[#172B22]">
            Confirm new password
          </label>
          <input
            id="reset-confirm-password"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3.5 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
          />
        </div>
        {error && <p role="alert" className="rounded-lg border border-[#E6D5D5] bg-[#FBF6F6] px-3.5 py-2.5 text-[13px] text-[#5E3333]">{error}</p>}
        {notice && <p role="status" className="rounded-lg border border-[#CFDACA] bg-[#E9F0E6] px-3.5 py-2.5 text-[13px] text-[#1C3D2E]">{notice}</p>}
        {notice ? (
          <button
            type="button"
            onClick={() => onNavigateRoute('login')}
            className="h-11 w-full rounded-lg bg-[#244D3A] text-[14px] font-medium text-white hover:bg-[#1B3B2C]"
          >
            Continue to Login
          </button>
        ) : (
          <button
            type="submit"
            disabled={busy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#244D3A] text-[14px] font-medium text-white hover:bg-[#1B3B2C] disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? 'Updating password...' : 'Update password'}
          </button>
        )}
      </form>
    </AuthLayout>
  );
}
