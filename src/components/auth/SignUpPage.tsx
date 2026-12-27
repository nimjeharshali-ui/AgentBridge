import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { signInWithGoogle, signUpWithEmail } from '../../services/authService';
import type { AppRoute } from '../../types/agentBridge';
import { AuthLayout, GoogleMark } from './AuthLayout';
import { evaluatePassword, PasswordStrength } from './PasswordStrength';

interface SignUpPageProps {
  onNavigateRoute: (route: AppRoute) => void;
  onSetPendingVerifyEmail: (email: string) => void;
}

export function SignUpPage({
  onNavigateRoute,
  onSetPendingVerifyEmail,
}: SignUpPageProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [policyModal, setPolicyModal] = useState<'terms' | 'privacy' | null>(null);

  useEffect(() => {
    if (!policyModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPolicyModal(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [policyModal]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    const { score, checks } = evaluatePassword(password);
    if (!checks.length || score < 3) {
      setError(
        'Please choose a stronger password (at least 8 characters with uppercase, lowercase, and a number or symbol).'
      );
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please agree to the Terms and Privacy Policy to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpWithEmail({
        fullName: trimmedName,
        email: trimmedEmail,
        password,
      });

      // Never keep password values in memory after submit.
      setPassword('');
      setConfirmPassword('');
      onSetPendingVerifyEmail(trimmedEmail);

      if (!result.ok) {
        setNotice(result.message);
      } else {
        onNavigateRoute('verify-email');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle();
      if (!result.ok) {
        setNotice(result.message);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your AgentBridge account."
      subtitle="Set up a calm workspace to discover independent AI agents and review every connection."
      onNavigateRoute={onNavigateRoute}
      footer={
        <>
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigateRoute('login')}
            className="font-semibold text-[#244D3A] hover:underline"
          >
            Login
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="signup-name"
            className="block text-[13px] font-medium text-[#172B22]"
          >
            Full Name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            required
            aria-invalid={Boolean(error && fullName.trim().length < 2)}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Your full name"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3.5 text-[14px] text-[#172B22] placeholder:text-[#7D9186] focus:border-[#244D3A] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="block text-[13px] font-medium text-[#172B22]"
          >
            Email Address
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={Boolean(error && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            placeholder="you@example.com"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3.5 text-[14px] text-[#172B22] placeholder:text-[#7D9186] focus:border-[#244D3A] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="block text-[13px] font-medium text-[#172B22]"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              aria-invalid={Boolean(
                error && (!evaluatePassword(password).checks.length || evaluatePassword(password).score < 3)
              )}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Create a strong password"
              className="h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] pl-3.5 pr-10 text-[14px] text-[#172B22] placeholder:text-[#7D9186] focus:border-[#244D3A] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#687D72] hover:text-[#172B22]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <PasswordStrength password={password} />
        </div>

        <div>
          <label
            htmlFor="signup-confirm"
            className="block text-[13px] font-medium text-[#172B22]"
          >
            Confirm Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="signup-confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              required
              aria-invalid={Boolean(confirmPassword && password !== confirmPassword)}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Re-enter your password"
              className="h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] pl-3.5 pr-10 text-[14px] text-[#172B22] placeholder:text-[#7D9186] focus:border-[#244D3A] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#687D72] hover:text-[#172B22]"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {confirmPassword && password !== confirmPassword && (
            <p className="mt-1.5 text-[12px] text-[#6B3A3A]">Passwords do not match.</p>
          )}
        </div>

        <label className="flex items-start gap-2.5 pt-1 text-[13px] leading-snug text-[#496054] cursor-pointer">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => {
              setAcceptedTerms(e.target.checked);
              if (error) setError(null);
            }}
            className="mt-0.5 h-4 w-4 rounded border-[#CBD6C7] accent-[#244D3A]"
          />
          <span>
            I agree to the{' '}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setPolicyModal('terms');
              }}
              className="font-medium text-[#244D3A] underline underline-offset-2"
            >
              Terms of Service
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setPolicyModal('privacy');
              }}
              className="font-medium text-[#244D3A] underline underline-offset-2"
            >
              Privacy Policy
            </button>
            .
          </span>
        </label>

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
            className="rounded-lg border border-[#D4DFD0] bg-[#F2F6F0] px-3.5 py-3 text-[13px] leading-relaxed text-[#2F453B] space-y-2"
          >
            <p>{notice}</p>
            <button
              type="button"
              onClick={() => onNavigateRoute('verify-email')}
              className="font-semibold text-[#244D3A] hover:underline"
            >
              Preview email verification screen
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#244D3A] text-[14px] font-medium text-white transition-colors hover:bg-[#1B3B2C] disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? 'Creating account...' : 'Create Account'}
        </button>

        <div className="relative py-2">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-[#EFF3ED]" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-white px-3 text-[12px] text-[#687D72]">or</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={googleLoading}
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-[#DCE5D8] bg-white text-[14px] font-medium text-[#172B22] transition-colors hover:bg-[#F4F7F1] disabled:opacity-60"
        >
          {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleMark />}
          Continue with Google
        </button>
      </form>

      {policyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
        >
          <div
            className="fixed inset-0 bg-[#172B22]/30 backdrop-blur-[2px]"
            onClick={() => setPolicyModal(null)}
            aria-hidden="true"
          />
          <div className="ab-dialog-enter relative w-full max-w-md rounded-2xl border border-[#DCE5D8] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EFF3ED] pb-3.5">
              <h2
                id="policy-modal-title"
                className="font-display text-[18px] font-semibold text-[#172B22]"
              >
                {policyModal === 'terms' ? 'Terms of Service (Preview)' : 'Privacy Policy (Preview)'}
              </h2>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-[#687D72] hover:bg-[#F4F7F1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-[13.5px] leading-relaxed text-[#496054]">
              {policyModal === 'terms'
                ? 'This is a frontend prototype of AgentBridge. Final Terms of Service should be published before enabling live user accounts.'
                : 'AgentBridge never stores passwords in localStorage and never exposes API keys in browser code. Publish your full Privacy Policy before connecting a live authentication provider.'}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="h-9 rounded-lg bg-[#244D3A] px-4 text-[13.5px] font-medium text-white hover:bg-[#1B3B2C]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
