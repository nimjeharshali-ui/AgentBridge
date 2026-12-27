import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { signInWithEmail, signInWithGoogle } from '../../services/authService';
import type { AppRoute } from '../../types/agentBridge';
import { AuthLayout, GoogleMark } from './AuthLayout';

interface LoginPageProps {
  onNavigateRoute: (route: AppRoute) => void;
  logoutNotice?: string | null;
}

export function LoginPage({ onNavigateRoute, logoutNotice }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signInWithEmail({
        email: trimmedEmail,
        password,
        rememberMe,
      });

      // Never keep password values in memory after submit.
      setPassword('');

      if (!result.ok) {
        setNotice(result.message);
      } else {
        onNavigateRoute('home');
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
      title="Welcome back."
      subtitle="Sign in to your AgentBridge workspace and choose whether to share task details with the model runtime."
      onNavigateRoute={onNavigateRoute}
      footer={
        <>
          Don&apos;t have an account yet?{' '}
          <button
            type="button"
            onClick={() => onNavigateRoute('signup')}
            className="font-semibold text-[#244D3A] hover:underline"
          >
            Sign Up
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {logoutNotice && !notice && (
          <div
            role="status"
            className="rounded-lg border border-[#CFDACA] bg-[#E9F0E6] px-3.5 py-2.5 text-[13px] text-[#1C3D2E]"
          >
            {logoutNotice}
          </div>
        )}

        <div>
          <label
            htmlFor="login-email"
            className="block text-[13px] font-medium text-[#172B22]"
          >
            Email Address
          </label>
          <input
            id="login-email"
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
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-[13px] font-medium text-[#172B22]"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => onNavigateRoute('forgot-password')}
              className="text-[12.5px] font-medium text-[#244D3A] hover:underline"
            >
              Forgot Password?
            </button>
          </div>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              aria-invalid={Boolean(error && !password)}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter your password"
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
        </div>

        <label className="flex items-center gap-2.5 pt-0.5 text-[13px] text-[#496054] cursor-pointer">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-[#CBD6C7] accent-[#244D3A]"
          />
          <span>Remember me on this device</span>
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
            className="rounded-lg border border-[#D4DFD0] bg-[#F2F6F0] px-3.5 py-3 text-[13px] leading-relaxed text-[#2F453B]"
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
          {submitting ? 'Checking sign-in...' : 'Login'}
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
    </AuthLayout>
  );
}
