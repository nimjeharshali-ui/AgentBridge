import { ArrowLeft, CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  getEmailVerificationStatus,
  isSupabaseConfigured,
  resendVerificationEmail,
} from '../../services/authService';
import type { AppRoute } from '../../types/agentBridge';
import { supabase } from '../../utils/supabase';
import { AuthLayout } from './AuthLayout';

interface VerifyEmailPageProps {
  email: string;
  onNavigateRoute: (route: AppRoute) => void;
}

export function VerifyEmailPage({ email, onNavigateRoute }: VerifyEmailPageProps) {
  const [targetEmail, setTargetEmail] = useState(email);
  const [resending, setResending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<'error' | 'success' | 'notice' | null>(null);
  const [verified, setVerified] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(true);

  useEffect(() => {
    if (email) setTargetEmail(email);
  }, [email]);

  useEffect(() => {
    let active = true;
    const { data: authListener } =
      supabase?.auth.onAuthStateChange((_event, session) => {
        if (!active || !session?.user.email_confirmed_at) return;
        setVerified(true);
        setStatusMessage('Your email address is verified. You can continue to AgentBridge.');
        setStatusKind('success');
        setCheckingVerification(false);
      }) ?? { data: { subscription: null } };
    getEmailVerificationStatus()
      .then((status) => {
        if (!active) return;
        setVerified(status.verified);
        if (status.verified) {
          setStatusMessage('Your email address is verified. You can continue to AgentBridge.');
          setStatusKind('success');
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStatusMessage(
          error instanceof Error ? error.message : 'Could not check the email verification status.'
        );
        setStatusKind('error');
      })
      .finally(() => {
        if (active) setCheckingVerification(false);
      });
    return () => {
      active = false;
      authListener.subscription?.unsubscribe();
    };
  }, []);

  const handleResend = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = targetEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setStatusMessage('Please enter a valid email address before requesting a verification link.');
      setStatusKind('error');
      return;
    }

    setResending(true);
    setStatusMessage(null);
    setStatusKind(null);
    try {
      const result = await resendVerificationEmail(cleaned);
      setStatusMessage(result.message);
      if (result.ok) {
        setStatusKind('success');
      } else if (result.prototypeNotice) {
        setStatusKind('notice');
      } else {
        setStatusKind('error');
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Check your email."
      subtitle={
        isSupabaseConfigured()
          ? 'Supabase Auth sends a confirmation link to verify your email address.'
          : 'Connect Supabase Auth to send and verify account confirmation emails.'
      }
      onNavigateRoute={onNavigateRoute}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <button
            type="button"
            onClick={() => onNavigateRoute('login')}
            className="inline-flex items-center gap-1.5 font-semibold text-[#244D3A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Login
          </button>
          <button
            type="button"
            onClick={() => onNavigateRoute('signup')}
            className="font-medium text-[#496054] hover:text-[#172B22] hover:underline"
          >
            Use a different email
          </button>
        </div>
      }
    >
      <form onSubmit={handleResend} className="space-y-5" noValidate>
        <div className="text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E9F0E6] text-[#244D3A]">
            <MailCheck className="h-6 w-6" strokeWidth={1.65} />
          </div>

          <div className="space-y-1.5">
            <p className="text-[14.5px] leading-relaxed text-[#496054]">
              {email ? (
                <>
                  Verification instructions apply to{' '}
                  <span className="font-semibold text-[#172B22]">{email}</span>.
                </>
              ) : (
                'Open the verification link from your inbox to finish activating your AgentBridge account.'
              )}
            </p>
            <p className="text-[13px] leading-relaxed text-[#687D72]">
              Didn&apos;t receive an email? Check your spam folder or request a new link below.
            </p>
          </div>
        </div>

        {!email && (
          <div>
            <label
              htmlFor="verify-email-input"
              className="block text-[13px] font-medium text-[#172B22]"
            >
              Email Address
            </label>
            <input
              id="verify-email-input"
              type="email"
              autoComplete="email"
              required
              aria-invalid={statusKind === 'error'}
              value={targetEmail}
              onChange={(e) => {
                setTargetEmail(e.target.value);
                if (statusKind === 'error') {
                  setStatusMessage(null);
                  setStatusKind(null);
                }
              }}
              placeholder="you@example.com"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3.5 text-[14px] text-[#172B22] placeholder:text-[#7D9186] focus:border-[#244D3A] focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {statusMessage && (
          <div
            role={statusKind === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-left text-[13px] leading-relaxed ${
              statusKind === 'error'
                ? 'border-[#E6D5D5] bg-[#FBF6F6] text-[#5E3333]'
                : statusKind === 'success'
                  ? 'border-[#CFDACA] bg-[#E9F0E6] text-[#1C3D2E]'
                  : 'border-[#D4DFD0] bg-[#F2F6F0] text-[#2F453B]'
            }`}
          >
            {statusKind === 'success' && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#244D3A]" />
            )}
            <span>{statusMessage}</span>
          </div>
        )}

        {verified ? (
          <button
            type="button"
            onClick={() => onNavigateRoute('home')}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#244D3A] text-[14px] font-medium text-white transition-colors hover:bg-[#1B3B2C]"
          >
            Continue to AgentBridge
          </button>
        ) : (
          <button
            type="submit"
            disabled={resending || checkingVerification}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#244D3A] text-[14px] font-medium text-white transition-colors hover:bg-[#1B3B2C] disabled:opacity-60"
          >
            {resending && <Loader2 className="h-4 w-4 animate-spin" />}
            {resending ? 'Sending link...' : 'Resend verification email'}
          </button>
        )}

        {!isSupabaseConfigured() && (
          <p className="text-center text-[12px] leading-relaxed text-[#687D72]">
            Verification email delivery is unavailable until Supabase Auth is configured.
          </p>
        )}
      </form>
    </AuthLayout>
  );
}
