import { ArrowLeft, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { isSupabaseConfigured, requestPasswordReset } from '../../services/authService';
import type { AppRoute } from '../../types/agentBridge';
import { AuthLayout } from './AuthLayout';

interface ForgotPasswordPageProps {
  onNavigateRoute: (route: AppRoute) => void;
}

export function ForgotPasswordPage({ onNavigateRoute }: ForgotPasswordPageProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSucceeded(false);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await requestPasswordReset(trimmedEmail);
      if (result.ok) {
        setSucceeded(true);
        setNotice(result.message);
      } else {
        setError(result.prototypeNotice ? null : result.message);
        setNotice(result.prototypeNotice ? result.message : null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password."
      subtitle={
        isSupabaseConfigured()
          ? 'Enter your account email and Supabase Auth will send password reset instructions.'
          : 'Connect Supabase Auth to send password reset instructions.'
      }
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
          <label
            htmlFor="forgot-email"
            className="block text-[13px] font-medium text-[#172B22]"
          >
            Email Address
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={Boolean(error)}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            placeholder="you@example.com"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3.5 text-[14px] text-[#172B22] placeholder:text-[#7D9186] focus:border-[#244D3A] focus:bg-white focus:outline-none"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#E6D5D5] bg-[#FBF6F6] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#5E3333]"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className={`rounded-lg border px-3.5 py-3 text-[13px] leading-relaxed ${
              succeeded
                ? 'border-[#CFDACA] bg-[#E9F0E6] text-[#1C3D2E]'
                : 'border-[#D4DFD0] bg-[#F2F6F0] text-[#2F453B]'
            }`}
          >
            {notice}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#244D3A] text-[14px] font-medium text-white transition-colors hover:bg-[#1B3B2C] disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? 'Sending link...' : 'Send Reset Link'}
        </button>
      </form>
    </AuthLayout>
  );
}
