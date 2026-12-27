
import type { UserProfile } from '../types/agentBridge';
import { supabase } from '../utils/supabase';

export interface AuthActionResult {
  ok: boolean;
  prototypeNotice?: boolean;
  message: string;
}

export interface ActiveSessionInfo {
  provider: 'Supabase Auth' | 'None (frontend prototype)';
  isAuthenticated: boolean;
  sessionLabel: string;
  deviceLabel: string;
  lastCheckedAt: string;
}

export interface EmailVerificationStatus {
  configured: boolean;
  authenticated: boolean;
  verified: boolean;
}

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

const NOT_CONNECTED_MESSAGE =
  'Supabase configuration is missing. Please check your .env file.';

// SIGN UP
export async function signUpWithEmail(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<AuthActionResult> {
  const client = supabase;
  if (!client) {
    return {
      ok: false,
      prototypeNotice: true,
      message: NOT_CONNECTED_MESSAGE,
    };
  }

  const { data, error } = await client.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: {
        full_name: input.fullName,
      },
      emailRedirectTo: `${window.location.origin}/verify-email`,
    },
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: data.user?.identities?.length === 0
      ? 'This email may already be registered. Please try signing in.'
      : 'Account created! Check your email for verification.',
  };
}

export async function getEmailVerificationStatus(): Promise<EmailVerificationStatus> {
  if (!supabase) {
    return { configured: false, authenticated: false, verified: false };
  }
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) {
    return { configured: true, authenticated: false, verified: false };
  }

  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return {
    configured: true,
    authenticated: true,
    verified: Boolean(data.user?.email_confirmed_at),
  };
}

// SIGN IN
export async function signInWithEmail(input: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<AuthActionResult> {
  const client = supabase;
  if (!client) {
    return {
      ok: false,
      prototypeNotice: true,
      message: NOT_CONNECTED_MESSAGE,
    };
  }

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(
      'agentbridge_remember_supabase_session',
      input.rememberMe ? 'true' : 'false'
    );
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  if (!data.user) {
    return { ok: false, message: 'Login failed. Please try again.' };
  }

  return {
    ok: true,
    message: 'Successfully logged in!',
  };
}

// GOOGLE SIGN IN
export async function signInWithGoogle(): Promise<AuthActionResult> {
  const client = supabase;
  if (!client) {
    return {
      ok: false,
      prototypeNotice: true,
      message: NOT_CONNECTED_MESSAGE,
    };
  }

  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  return { ok: true, message: 'Redirecting to Google sign-in...' };
}

// PASSWORD RESET
export async function requestPasswordReset(
  email: string
): Promise<AuthActionResult> {
  const client = supabase;
  if (!client) {
    return {
      ok: false,
      prototypeNotice: true,
      message: NOT_CONNECTED_MESSAGE,
    };
  }

  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: 'Password reset instructions have been requested.',
  };
}

// RESEND VERIFICATION EMAIL
export async function resendVerificationEmail(
  email: string
): Promise<AuthActionResult> {
  const client = supabase;
  if (!client) {
    return {
      ok: false,
      prototypeNotice: true,
      message: NOT_CONNECTED_MESSAGE,
    };
  }

  const { error } = await client.auth.resend({
    type: 'signup',
    email,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: 'Verification email requested successfully.',
  };
}

// CHANGE PASSWORD
export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<AuthActionResult> {
  const client = supabase;
  if (!client) {
    return {
      ok: false,
      prototypeNotice: true,
      message: NOT_CONNECTED_MESSAGE,
    };
  }

  const { data: sessionData, error: sessionError } =
    await client.auth.getSession();

  if (sessionError || !sessionData.session) {
    return {
      ok: false,
      message: 'Please log in before changing your password.',
    };
  }

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) return { ok: false, message: userError.message };
  if (!userData.user?.email) {
    return { ok: false, message: 'The signed-in account has no email address to verify.' };
  }
  const { error: passwordError } = await client.auth.signInWithPassword({
    email: userData.user.email,
    password: input.currentPassword,
  });
  if (passwordError) {
    return { ok: false, message: 'The current password is incorrect.' };
  }

  const { error } = await client.auth.updateUser({
    password: input.newPassword,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: 'Password updated successfully.',
  };
}

export async function setPasswordFromRecovery(
  newPassword: string
): Promise<AuthActionResult> {
  const client = supabase;
  if (!client) {
    return {
      ok: false,
      prototypeNotice: true,
      message: NOT_CONNECTED_MESSAGE,
    };
  }

  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError) return { ok: false, message: sessionError.message };
  if (!sessionData.session) {
    return {
      ok: false,
      message: 'This recovery link is invalid or expired. Request a new password reset email.',
    };
  }

  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Your password was updated successfully.' };
}

// ACCOUNT DELETION
// Requires a secure server-side endpoint.
export async function deleteAccount(): Promise<AuthActionResult> {
  return {
    ok: false,
    prototypeNotice: true,
    message: 'Account deletion requires a secure server-side endpoint.',
  };
}

// SIGN OUT
export async function signOutSession(): Promise<AuthActionResult> {
  const client = supabase;
  if (!client) {
    return {
      ok: false,
      prototypeNotice: true,
      message: NOT_CONNECTED_MESSAGE,
    };
  }

  const { error } = await client.auth.signOut();

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: 'You have been logged out.',
  };
}

// ACTIVE SESSION INFORMATION
export async function getActiveSessionInfo(): Promise<ActiveSessionInfo> {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';

  const deviceLabel = /Mobile|Android|iPhone|iPad/i.test(ua)
    ? 'Mobile browser'
    : 'Desktop browser';

  if (!supabase) {
    return {
      provider: 'None (frontend prototype)',
      isAuthenticated: false,
      sessionLabel: 'Supabase is not configured.',
      deviceLabel,
      lastCheckedAt: new Date().toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      }),
    };
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  return {
    provider: 'Supabase Auth',
    isAuthenticated: Boolean(data.session),
    sessionLabel: data.session ? 'Authenticated Supabase session' : 'No active Supabase session',
    deviceLabel,
    lastCheckedAt: new Date().toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    }),
  };
}

// PROFILE DATA MAPPING
export function toSupabaseProfilePayload(profile: UserProfile) {
  return {
    full_name: profile.name.trim(),
    username: profile.username.trim().toLowerCase(),
    bio: profile.bio.trim(),
    workspace_name: profile.workspaceName.trim(),
    avatar_url: profile.avatarUrl.startsWith('data:')
      ? null
      : profile.avatarUrl,
    updated_at: new Date().toISOString(),
  };
}
