import {
  AlertTriangle,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cpu,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Info,
  Loader2,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Shield,
  Sun,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { USER_AVATAR_URL } from '../data/seedData';
import {
  changePassword,
  deleteAccount,
  getActiveSessionInfo,
  isSupabaseConfigured,
} from '../services/authService';
import type { ActiveSessionInfo } from '../services/authService';
import type {
  AccentColor,
  Agent,
  DateFormatOption,
  NavPage,
  RegionalPreferences,
  ServerAiConfigStatus,
  ThemeMode,
  UserProfile,
} from '../types/agentBridge';
import {
  CURRENCY_OPTIONS,
  LANGUAGE_OPTIONS,
  REGION_OPTIONS,
  TIMEZONE_OPTIONS,
  type CurrencyCode,
} from '../utils/currencies';
import { supabase } from '../utils/supabase';
import { AgentIcon } from './AgentIcon';
import { evaluatePassword } from './auth/PasswordStrength';
import { ConfirmDialog } from './ConfirmDialog';
import { UserAvatar } from './UserAvatar';

interface SettingsViewProps {
  user: UserProfile;
  agents: Agent[];
  activityCount: number;
  onSaveUser: (updated: UserProfile, toastMessage?: string) => void;
  onRevokeAgent: (agentId: string) => void;
  onClearActivityHistory: () => void;
  onResetWorkspace: () => void;
  onNavigate: (page: NavPage) => void;
}

const SECTION_LINKS = [
  { id: 'account', label: 'Account', icon: UserCog },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'privacy', label: 'Privacy & Security', icon: Shield },
  { id: 'regional', label: 'Language & Region', icon: Globe },
  { id: 'ai-model', label: 'Advanced: AI Model', icon: Cpu },
  { id: 'about', label: 'About', icon: Info },
  { id: 'danger', label: 'Danger Zone', icon: AlertTriangle },
] as const;

const THEME_OPTIONS: {
  id: ThemeMode;
  label: string;
  desc: string;
  icon: typeof Sun;
}[] = [
  { id: 'light', label: 'Light mode', desc: 'Warm cream canvas', icon: Sun },
  { id: 'dark', label: 'Dark mode', desc: 'Calm deep forest slate', icon: Moon },
  { id: 'system', label: 'System', desc: 'Follow device setting', icon: Monitor },
];

const ACCENT_OPTIONS: {
  id: AccentColor;
  label: string;
  description: string;
  swatch: string;
}[] = [
  { id: 'forest', label: 'Forest', description: 'Classic deep green', swatch: '#244D3A' },
  { id: 'pine', label: 'Pine', description: 'Cool blue-tinted green', swatch: '#1E5248' },
  { id: 'moss', label: 'Moss', description: 'Warm botanical olive', swatch: '#3A5A32' },
  { id: 'eucalyptus', label: 'Eucalyptus', description: 'Soft sage-green', swatch: '#45685A' },
];

function isSafeImageSrc(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/') || url.startsWith('https://')) return true;
  return /^data:image\/(png|jpeg|webp|gif);base64,/i.test(url);
}

export function SettingsView({
  user,
  agents,
  activityCount,
  onSaveUser,
  onRevokeAgent,
  onClearActivityHistory,
  onResetWorkspace,
  onNavigate,
}: SettingsViewProps) {
  // Change password state (never persisted to localStorage)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<ActiveSessionInfo | null>(null);
  const [sessionInfoError, setSessionInfoError] = useState<string | null>(null);

  // Advanced / Admin: server-backed AI model configuration state (collapsed by default)
  const [aiSectionOpen, setAiSectionOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState<ServerAiConfigStatus | null>(null);
  const [aiLoading, setAiLoading] = useState(true);
  const [aiLoadError, setAiLoadError] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<'gemini' | 'openai' | 'anthropic'>('gemini');
  const [selectedModel, setSelectedModel] = useState<'gemini-helium' | 'gemini-3.5-flash-lite'>(
    'gemini-helium'
  );
  const [showKeyDetails, setShowKeyDetails] = useState(false);
  const [savingAi, setSavingAi] = useState(false);
  const [saveAiNotice, setSaveAiNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [testingAi, setTestingAi] = useState(false);
  const [testAiResult, setTestAiResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Privacy & Danger Zone confirmation state
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [confirmClearActivity, setConfirmClearActivity] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);

  // About in-app modals
  const [infoModal, setInfoModal] = useState<'docs' | 'support' | null>(null);

  const connectedAgents = agents.filter((a) => a.connected);
  const avatarSrc = isSafeImageSrc(user.avatarUrl) ? user.avatarUrl : USER_AVATAR_URL;

  useEffect(() => {
    let active = true;
    getActiveSessionInfo()
      .then((info) => {
        if (active) setSessionInfo(info);
      })
      .catch(() => {
        if (active) setSessionInfoError('Could not verify the Supabase session.');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadAiConfig() {
      setAiLoading(true);
      setAiLoadError(null);
      try {
        let token: string | null = null;
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          token = data.session?.access_token ?? null;
        }
        if (!token) {
          if (!active) return;
          setAiLoadError('Sign in with your Supabase account to view and manage AI model settings.');
          return;
        }
        const res = await fetch('/api/ai/config', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(errBody?.error ?? 'Could not reach the AgentBridge backend configuration endpoint.');
        }
        const data = (await res.json()) as ServerAiConfigStatus;
        if (!active) return;
        setAiStatus(data);
        setSelectedProvider(data.provider);
        setSelectedModel(data.model);
      } catch {
        if (!active) return;
        setAiLoadError(
          'Backend AI configuration service is currently unreachable.'
        );
      } finally {
        if (active) setAiLoading(false);
      }
    }
    loadAiConfig();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!infoModal) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setInfoModal(null);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [infoModal]);

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordNotice(null);

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    const { score, checks } = evaluatePassword(newPassword);
    if (!checks.length || score < 3) {
      setPasswordError(
        'Choose a new password with at least 8 characters, uppercase and lowercase letters, and a number or symbol.'
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordBusy(true);
    try {
      const result = await changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordNotice(result.message);
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    setDeleteBusy(true);
    setDeleteNotice(null);
    try {
      const result = await deleteAccount();
      setDeleteDialogOpen(false);
      setDeleteNotice(result.message);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleThemeChange = (themeMode: ThemeMode) => {
    onSaveUser(
      {
        ...user,
        appearance: {
          ...user.appearance,
          themeMode,
        },
      },
      `Theme set to ${themeMode}`
    );
  };

  const handleAccentChange = (accentColor: AccentColor) => {
    const label = ACCENT_OPTIONS.find((a) => a.id === accentColor)?.label ?? accentColor;
    onSaveUser(
      {
        ...user,
        appearance: {
          ...user.appearance,
          accentColor,
        },
      },
      `${label} accent applied`
    );
  };

  const handlePrivacyToggle = (
    key: 'alwaysAskBeforeConnecting' | 'alwaysAskBeforeSending' | 'saveActivityHistory'
  ) => {
    onSaveUser(
      {
        ...user,
        [key]: !user[key],
      },
      'Privacy preference updated'
    );
  };

  const handleNotificationToggle = (
    key:
      | 'emailNotifications'
      | 'connectionRequests'
      | 'taskCompletion'
      | 'agentActivity'
      | 'agentErrors'
  ) => {
    onSaveUser(
      {
        ...user,
        notifications: {
          ...user.notifications,
          [key]: !user.notifications[key],
        },
      },
      'Notification preference saved'
    );
  };

  const handlePreferenceChange = <K extends keyof RegionalPreferences>(
    key: K,
    value: RegionalPreferences[K],
    toastMessage: string
  ) => {
    onSaveUser(
      {
        ...user,
        preferences: {
          ...user.preferences,
          [key]: value,
        },
      },
      toastMessage
    );
  };

  const getAuthHeaders = async (): Promise<Record<string, string> | null> => {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.access_token) return null;
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session.access_token}`,
    };
  };

  const handleSaveAiConfig = async () => {
    setSavingAi(true);
    setSaveAiNotice(null);
    try {
      const headers = await getAuthHeaders();
      if (!headers) {
        setSaveAiNotice({
          ok: false,
          text: 'Sign in with your Supabase account before changing AI model settings.',
        });
        return;
      }
      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          provider: selectedProvider,
          model: selectedModel,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        config?: ServerAiConfigStatus;
      };
      if (!res.ok || !data.ok) {
        setSaveAiNotice({
          ok: false,
          text: data.error ?? 'Could not save model configuration on the server.',
        });
        return;
      }
      if (data.config) setAiStatus(data.config);
      setSaveAiNotice({
        ok: true,
        text: data.message ?? 'Configuration saved on the server for this session.',
      });
    } catch {
      setSaveAiNotice({
        ok: false,
        text: 'Unable to reach the server to save configuration.',
      });
    } finally {
      setSavingAi(false);
    }
  };

  const handleTestAiConnection = async () => {
    setTestingAi(true);
    setTestAiResult(null);
    try {
      const headers = await getAuthHeaders();
      if (!headers) {
        setTestAiResult({
          ok: false,
          text: 'Sign in with your Supabase account before running a live Gemini connection test.',
        });
        return;
      }
      const res = await fetch('/api/ai/test', {
        method: 'POST',
        headers,
        body: JSON.stringify({ model: selectedModel }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        config?: ServerAiConfigStatus;
      };
      if (data.config) setAiStatus(data.config);
      setTestAiResult({
        ok: Boolean(res.ok && data.ok),
        text: data.message ?? (res.ok ? 'Connection succeeded.' : 'Connection test failed.'),
      });
    } catch {
      setTestAiResult({
        ok: false,
        text: 'Could not reach the backend server to run the connection test.',
      });
    } finally {
      setTestingAi(false);
    }
  };

  const scrollToSection = (id: string) => {
    if (id === 'ai-model') {
      setAiSectionOpen(true);
    }
    const el = document.getElementById(`settings-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="mx-auto max-w-[1040px] pb-20">
      <header className="pb-8 border-b border-[#E3EAE0] pt-2">
        <h1 className="font-display text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] text-[#172B22]">
          Settings
        </h1>
        <p className="mt-2 max-w-[600px] text-[15px] leading-[1.6] text-[#496054]">
          Manage your account, appearance, notifications, privacy, and workspace preferences.
        </p>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-12">
        {/* Jump navigation */}
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-[104px] space-y-1">
            {SECTION_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium text-[#496054] transition-colors hover:bg-[#EDF3EB] hover:text-[#172B22]"
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        item.id === 'danger' ? 'text-[#7A3B3B]' : 'text-[#73887D]'
                      }`}
                      strokeWidth={1.65}
                    />
                    <span className={item.id === 'danger' ? 'text-[#6B3A3A]' : undefined}>
                      {item.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="space-y-8 min-w-0">
          {/* 1. ACCOUNT */}
          <section id="settings-account" className="calm-card rounded-xl p-6 sm:p-7 scroll-mt-28 space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between border-b border-[#EFF3ED] pb-5">
              <div>
                <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
                  Account
                </h2>
                <p className="mt-1 text-[13.5px] text-[#687D72]">
                  Your profile lives on its own page. Password changes use the signed-in Supabase Auth account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('edit-profile')}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13px] font-medium text-[#172B22] transition-colors hover:bg-[#F4F7F1] shrink-0"
              >
                Edit Profile
              </button>
            </div>

            {/* Account summary */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <UserAvatar name={user.name} avatarUrl={avatarSrc} size="md" />
              <div className="min-w-0 space-y-0.5">
                <p className="truncate font-display text-[16px] font-semibold text-[#172B22]">
                  {user.name}
                  {user.username && (
                    <span className="ml-2 font-sans text-[13px] font-normal text-[#687D72]">
                      @{user.username}
                    </span>
                  )}
                </p>
                <p className="truncate text-[13.5px] text-[#496054]">{user.email}</p>
                <p className="text-[12.5px] text-[#687D72]">
                  Workspace: {user.workspaceName} · Display profile saved in this browser
                </p>
              </div>
            </div>

            {/* Change password */}
            <form
              onSubmit={handleChangePassword}
              className="border-t border-[#EFF3ED] pt-6 space-y-4"
              noValidate
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[14px] font-semibold text-[#172B22]">
                    Change password{' '}
                    <span className="ml-1.5 font-normal text-[12.5px] text-[#687D72]">
                      · {isSupabaseConfigured() ? 'Supabase Auth' : 'Not configured'}
                    </span>
                  </h3>
                  <p className="mt-0.5 text-[12.5px] text-[#687D72]">
                    Your current password is re-verified through Supabase Auth. Passwords are never saved in your browser.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  aria-label={showPasswords ? 'Hide password fields' : 'Show password fields'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white text-[#496054] hover:bg-[#F4F7F1]"
                >
                  {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="current-password"
                    className="block text-[12.5px] font-medium text-[#172B22]"
                  >
                    Current password
                  </label>
                  <input
                    id="current-password"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[13.5px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-[12.5px] font-medium text-[#172B22]"
                  >
                    New password
                  </label>
                  <input
                    id="new-password"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[13.5px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="confirm-new-password"
                    className="block text-[12.5px] font-medium text-[#172B22]"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="confirm-new-password"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[13.5px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {passwordError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#E6D5D5] bg-[#FBF6F6] px-3.5 py-2.5 text-[13px] text-[#5E3333]"
                >
                  {passwordError}
                </div>
              )}

              {passwordNotice && (
                <div
                  role="status"
                  className="rounded-lg border border-[#D4DFD0] bg-[#F2F6F0] px-3.5 py-2.5 text-[13px] text-[#2F453B]"
                >
                  {passwordNotice}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13px] font-medium text-[#172B22] transition-colors hover:bg-[#F4F7F1] disabled:opacity-60"
                >
                  {passwordBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Update password
                </button>
              </div>
            </form>

            {/* Email preferences */}
            <div className="flex items-start justify-between gap-4 border-t border-[#EFF3ED] pt-5">
              <div>
                <p className="text-[14px] font-medium text-[#172B22]">Email updates</p>
                <p className="mt-0.5 text-[13px] text-[#687D72]">
                  Preference saved in this browser. Email delivery is not yet connected.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={user.notifications.emailNotifications}
                aria-label="Enable email notifications"
                onClick={() => handleNotificationToggle('emailNotifications')}
                className={`relative mt-0.5 inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  user.notifications.emailNotifications ? 'bg-[#244D3A]' : 'bg-[#CBD6C7]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    user.notifications.emailNotifications ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* 2. APPEARANCE */}
          <section id="settings-appearance" className="calm-card rounded-xl p-6 sm:p-7 scroll-mt-28 space-y-7">
            <div className="border-b border-[#EFF3ED] pb-5">
              <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
                Appearance
              </h2>
              <p className="mt-1 text-[13.5px] text-[#687D72]">
                Choose your theme and green accent colour.
              </p>
            </div>

            <div>
              <p className="text-[13.5px] font-medium text-[#172B22]">Theme</p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {THEME_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = user.appearance.themeMode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleThemeChange(option.id)}
                      aria-pressed={active}
                      className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-colors ${
                        active
                          ? 'border-[#244D3A] bg-[#E9F0E6]'
                          : 'border-[#DCE5D8] bg-[#FAFBF9] hover:border-[#C2D0BD]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <Icon
                          className={`h-4 w-4 ${active ? 'text-[#244D3A]' : 'text-[#687D72]'}`}
                          strokeWidth={1.75}
                        />
                        {active && <Check className="h-4 w-4 text-[#244D3A]" strokeWidth={2.2} />}
                      </div>
                      <div>
                        <p className="text-[14px] font-semibold text-[#172B22]">{option.label}</p>
                        <p className="mt-0.5 text-[12.5px] text-[#687D72]">{option.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-[13.5px] font-medium text-[#172B22]">Accent colour</p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {ACCENT_OPTIONS.map((accent) => {
                  const active = user.appearance.accentColor === accent.id;
                  return (
                    <button
                      key={accent.id}
                      type="button"
                      onClick={() => handleAccentChange(accent.id)}
                      aria-pressed={active}
                      className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-[#244D3A] bg-[#E9F0E6]'
                          : 'border-[#DCE5D8] bg-[#FAFBF9] hover:border-[#C2D0BD]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: accent.swatch }}
                        className="h-6 w-6 shrink-0 rounded-full border border-black/10"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-semibold text-[#172B22]">
                          {accent.label}
                        </span>
                        <span className="block truncate text-[11.5px] text-[#687D72]">
                          {active ? 'Selected' : accent.description.split(' ')[0]}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. NOTIFICATIONS */}
          <section id="settings-notifications" className="calm-card rounded-xl p-6 sm:p-7 scroll-mt-28 space-y-4">
            <div className="border-b border-[#EFF3ED] pb-5">
              <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
                Notifications
              </h2>
              <p className="mt-1 text-[13.5px] text-[#687D72]">
                Choose which workspace alerts appear. Saved in this browser.
              </p>
            </div>

            <div className="divide-y divide-[#EFF3ED]">
              {(
                [
                  {
                    key: 'connectionRequests',
                    label: 'Connection requests',
                    desc: 'Alert when an agent asks for permission to connect or collaborate.',
                  },
                  {
                    key: 'taskCompletion',
                    label: 'Task completion',
                    desc: 'Alert when combined results are ready to review.',
                  },
                  {
                    key: 'agentActivity',
                    label: 'Agent activity',
                    desc: 'Alert when connected agents send requests or return updates.',
                  },
                  {
                    key: 'agentErrors',
                    label: 'Agent errors',
                    desc: 'Alert if a request fails or a connection cannot be completed.',
                  },
                ] as const
              ).map((item) => {
                const checked = user.notifications[item.key];
                return (
                  <div key={item.key} className="flex items-start justify-between gap-4 py-4">
                    <div>
                      <p className="text-[14px] font-medium text-[#172B22]">{item.label}</p>
                      <p className="mt-0.5 text-[13px] text-[#687D72]">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      aria-label={item.label}
                      onClick={() => handleNotificationToggle(item.key)}
                      className={`relative mt-0.5 inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        checked ? 'bg-[#244D3A]' : 'bg-[#CBD6C7]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          checked ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. PRIVACY & SECURITY */}
          <section id="settings-privacy" className="calm-card rounded-xl p-6 sm:p-7 scroll-mt-28 space-y-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-[#EFF3ED] pb-5">
              <div>
                <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
                  Privacy &amp; security
                </h2>
                <p className="mt-1 text-[13.5px] text-[#687D72]">
                  Control agent approvals, active sessions, connected agents, and activity history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('trust')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#172B22] transition-colors hover:bg-[#F4F7F1] shrink-0"
              >
                Open Trust Center
                <ChevronRight className="h-3.5 w-3.5 text-[#687D72]" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] p-4 space-y-1.5">
                <p className="text-[13px] font-semibold text-[#172B22]">Credential storage</p>
                <p className="text-[12.5px] leading-relaxed text-[#496054]">
                  AgentBridge does not store passwords. Supabase Auth manages session tokens in browser storage, and the runtime stores BYOK profiles in origin-scoped storage.
                </p>
              </div>

              <div className="rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] p-4 space-y-1.5">
                <p className="text-[13px] font-semibold text-[#172B22]">Active session</p>
                <p className="text-[12.5px] leading-relaxed text-[#496054]">
                  {sessionInfoError ??
                    sessionInfo?.sessionLabel ??
                    'Checking Supabase session…'}
                </p>
                <p className="text-[12px] text-[#687D72]">
                  Provider: {sessionInfo?.provider ?? 'Checking…'}
                  {sessionInfo ? ` · ${sessionInfo.deviceLabel}` : ''}
                </p>
              </div>
            </div>

            {/* Approval toggles */}
            <div>
              <h3 className="text-[14px] font-semibold text-[#172B22]">Permission controls</h3>
              <div className="mt-2 divide-y divide-[#EFF3ED] border-t border-[#EFF3ED]">
                {(
                  [
                    {
                      key: 'alwaysAskBeforeConnecting',
                      label: 'Always ask before connecting a new agent',
                      desc: 'Review what an agent needs and approve it first.',
                    },
                    {
                      key: 'alwaysAskBeforeSending',
                      label: 'Always ask before sharing information',
                      desc: 'Keep results as drafts until you approve next steps.',
                    },
                    {
                      key: 'saveActivityHistory',
                      label: 'Record events in Activity',
                      desc: 'Log task creation, permissions, and replies in your timeline.',
                    },
                  ] as const
                ).map((item) => {
                  const checked = user[item.key];
                  return (
                    <div key={item.key} className="flex items-start justify-between gap-4 py-4">
                      <div>
                        <p className="text-[14px] font-medium text-[#172B22]">{item.label}</p>
                        <p className="mt-0.5 text-[13px] text-[#687D72]">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={item.label}
                        onClick={() => handlePrivacyToggle(item.key)}
                        className={`relative mt-0.5 inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                          checked ? 'bg-[#244D3A]' : 'bg-[#CBD6C7]'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            checked ? 'translate-x-5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Connected agents */}
            <div className="space-y-3 border-t border-[#EFF3ED] pt-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-[14px] font-semibold text-[#172B22]">Connected agents</h3>
                  <p className="mt-0.5 text-[12.5px] text-[#687D72]">
                    {connectedAgents.length === 0
                      ? 'No agents currently have access.'
                      : `${connectedAgents.length} ${connectedAgents.length === 1 ? 'agent' : 'agents'} currently connected.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('connections')}
                  className="text-[13px] font-medium text-[#244D3A] hover:underline shrink-0"
                >
                  View all
                </button>
              </div>

              {connectedAgents.length === 0 ? (
                <div className="rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] px-4 py-4 text-[13px] text-[#687D72]">
                  Approved agents appear here so you can revoke access anytime.
                </div>
              ) : (
                <ul className="divide-y divide-[#EFF3ED] rounded-xl border border-[#E3EAE0] bg-[#FAFBF9]">
                  {connectedAgents.map((agent) => (
                    <li
                      key={agent.id}
                      className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AgentIcon icon={agent.icon} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-medium text-[#172B22]">
                            {agent.name}
                          </p>
                          <p className="truncate text-[12px] text-[#687D72]">{agent.origin}</p>
                        </div>
                      </div>
                      {confirmRevokeId === agent.id ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onRevokeAgent(agent.id);
                              setConfirmRevokeId(null);
                            }}
                            className="h-8 rounded-lg bg-[#642E2E] px-3 text-[12.5px] font-medium text-white hover:bg-[#7A3B3B]"
                          >
                            Confirm revoke
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRevokeId(null)}
                            className="h-8 rounded-lg border border-[#DCE5D8] bg-white px-3 text-[12.5px] font-medium text-[#496054] hover:bg-[#F4F7F1]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRevokeId(agent.id)}
                          className="h-8 rounded-lg border border-[#DCE5D8] bg-white px-3 text-[12.5px] font-medium text-[#6B3A3A] transition-colors hover:bg-[#FBF6F6] hover:border-[#D8BDBD] shrink-0 self-start sm:self-center"
                        >
                          Revoke access
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Clear activity history */}
            <div className="flex flex-col gap-3 border-t border-[#EFF3ED] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[14px] font-medium text-[#172B22]">Clear activity history</p>
                <p className="mt-0.5 text-[12.5px] text-[#687D72] tabular-nums">
                  {activityCount === 0
                    ? 'Your activity timeline is empty.'
                    : `Remove ${activityCount} recorded ${activityCount === 1 ? 'event' : 'events'} from this browser.`}
                </p>
              </div>
              {!confirmClearActivity ? (
                <button
                  type="button"
                  disabled={activityCount === 0}
                  onClick={() => setConfirmClearActivity(true)}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#496054] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22] disabled:opacity-50 shrink-0 self-start sm:self-center"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear history
                </button>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClearActivityHistory();
                      setConfirmClearActivity(false);
                    }}
                    className="h-9 rounded-lg bg-[#642E2E] px-3.5 text-[13px] font-medium text-white hover:bg-[#7A3B3B]"
                  >
                    Confirm clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearActivity(false)}
                    className="h-9 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#496054] hover:bg-[#F4F7F1]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* 5. LANGUAGE, REGIONAL & CURRENCY PREFERENCES */}
          <section id="settings-regional" className="calm-card rounded-xl p-6 sm:p-7 scroll-mt-28 space-y-6">
            <div className="border-b border-[#EFF3ED] pb-5">
              <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
                Language, regional &amp; currency preferences
              </h2>
              <p className="mt-1 text-[13.5px] text-[#687D72]">
                Set your preferred language, local formats, and default currency for new tasks.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pref-language"
                  className="block text-[13px] font-medium text-[#172B22]"
                >
                  Language
                </label>
                <select
                  id="pref-language"
                  value={user.preferences.language}
                  onChange={(e) => {
                    const chosen = LANGUAGE_OPTIONS.find((l) => l.code === e.target.value);
                    handlePreferenceChange(
                      'language',
                      e.target.value,
                      `Language preference set to ${chosen?.label ?? e.target.value}`
                    );
                  }}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[12px] text-[#687D72]">
                  Saved for future localization. Interface labels currently display in English.
                </p>
              </div>

              <div>
                <label
                  htmlFor="pref-region"
                  className="block text-[13px] font-medium text-[#172B22]"
                >
                  Region
                </label>
                <select
                  id="pref-region"
                  value={user.preferences.region}
                  onChange={(e) =>
                    handlePreferenceChange(
                      'region',
                      e.target.value,
                      `Region set to ${e.target.value}`
                    )
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                >
                  {REGION_OPTIONS.map((region) => (
                    <option key={region} value={region}>
                      {region}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="pref-date-format"
                  className="block text-[13px] font-medium text-[#172B22]"
                >
                  Date format
                </label>
                <select
                  id="pref-date-format"
                  value={user.preferences.dateFormat}
                  onChange={(e) =>
                    handlePreferenceChange(
                      'dateFormat',
                      e.target.value as DateFormatOption,
                      `Date format set to ${e.target.value}`
                    )
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                >
                  <option value="DD/MM/YYYY">DD/MM/YYYY (e.g. 27/12/2026)</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY (e.g. 12/27/2026)</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD (e.g. 2026-12-27)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pref-timezone"
                  className="block text-[13px] font-medium text-[#172B22]"
                >
                  Time zone
                </label>
                <select
                  id="pref-timezone"
                  value={user.preferences.timezone}
                  onChange={(e) =>
                    handlePreferenceChange(
                      'timezone',
                      e.target.value,
                      `Time zone set to ${e.target.value}`
                    )
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="border-t border-[#EFF3ED] pt-6 space-y-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <div>
                  <label
                    htmlFor="pref-currency"
                    className="block text-[14px] font-semibold text-[#172B22]"
                  >
                    Default currency
                  </label>
                  <p className="mt-0.5 text-[12.5px] text-[#687D72]">
                    Used by default for new tasks. You can override the currency for any individual task while creating it.
                  </p>
                </div>
                <span className="font-mono text-[12.5px] font-medium text-[#244D3A] shrink-0">
                  Current: {user.preferences.currency}
                </span>
              </div>

              <div className="max-w-sm">
                <select
                  id="pref-currency"
                  value={user.preferences.currency}
                  onChange={(e) => {
                    const nextCode = e.target.value as CurrencyCode;
                    const opt = CURRENCY_OPTIONS.find((c) => c.code === nextCode);
                    handlePreferenceChange(
                      'currency',
                      nextCode,
                      `Default currency set to ${opt ? `${opt.code} (${opt.label})` : nextCode}`
                    );
                  }}
                  className="h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                >
                  {CURRENCY_OPTIONS.map((currency) => (
                    <option key={currency.code} value={currency.code}>
                      {currency.code} — {currency.label} ({currency.symbol})
                    </option>
                  ))}
                </select>
              </div>

              <p className="rounded-lg border border-[#E3EAE0] bg-[#FAFBF9] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#496054]">
                INR is set as the initial default preference. Live exchange rates are not fetched or applied in this preview.
              </p>
            </div>
          </section>

          {/* 6. ADVANCED / ADMIN: AI MODEL CONFIGURATION */}
          <section id="settings-ai-model" className="calm-card overflow-hidden rounded-xl scroll-mt-28">
            <button
              type="button"
              onClick={() => setAiSectionOpen((prev) => !prev)}
              aria-expanded={aiSectionOpen}
              aria-controls="advanced-ai-config-panel"
              className="flex w-full items-center justify-between gap-4 p-6 sm:p-7 text-left transition-colors hover:bg-[#FAFBF9]"
            >
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-[#52695D]">Advanced · Admin</p>
                <h2 className="mt-0.5 font-display text-[17px] font-semibold text-[#172B22]">
                  AI model configuration
                </h2>
                <p className="mt-1 text-[13.5px] text-[#687D72]">
                  Server-side provider and model settings. API secrets are never exposed in the browser.
                </p>
              </div>
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white text-[#496054]">
                {aiSectionOpen ? (
                  <ChevronUp className="h-4 w-4" strokeWidth={1.85} />
                ) : (
                  <ChevronDown className="h-4 w-4" strokeWidth={1.85} />
                )}
              </span>
            </button>

            {aiSectionOpen && (
              <div
                id="advanced-ai-config-panel"
                className="border-t border-[#EFF3ED] p-6 sm:p-7 space-y-6"
              >
                {aiLoading ? (
                  <div className="flex items-center gap-2.5 py-4 text-[13.5px] text-[#687D72]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking server configuration...
                  </div>
                ) : aiLoadError ? (
                  <div className="rounded-xl border border-[#E6D5D5] bg-[#FBF6F6] p-4 text-[13.5px] leading-relaxed text-[#5E3333]">
                    {aiLoadError}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="ai-provider"
                          className="block text-[13px] font-medium text-[#172B22]"
                        >
                          Supported LLM provider
                        </label>
                        <select
                          id="ai-provider"
                          value={selectedProvider}
                          onChange={(e) =>
                            setSelectedProvider(
                              e.target.value as 'gemini' | 'openai' | 'anthropic'
                            )
                          }
                          className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                        >
                          {(aiStatus?.supportedProviders ?? []).map((provider) => (
                            <option
                              key={provider.id}
                              value={provider.id}
                              disabled={!provider.available}
                            >
                              {provider.name}
                              {!provider.available ? ' (Not configured)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="ai-model"
                          className="block text-[13px] font-medium text-[#172B22]"
                        >
                          Gemini model
                        </label>
                        <select
                          id="ai-model"
                          value={selectedModel}
                          onChange={(e) =>
                            setSelectedModel(
                              e.target.value as 'gemini-helium' | 'gemini-3.5-flash-lite'
                            )
                          }
                          className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                        >
                          {(aiStatus?.supportedModels ?? []).map((model) => (
                            <option key={model.id} value={model.id}>
                              {model.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-[#172B22]">
                          Gemini API key (server-managed)
                        </span>
                        <span className="text-[12.5px] font-medium text-[#496054]">
                          {aiStatus?.geminiConfigured
                            ? 'Configured on server'
                            : 'Not configured on server'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div
                          aria-readonly="true"
                          className="flex h-10 flex-1 items-center rounded-lg border border-[#DCE5D8] bg-[#F8FAF6] px-3.5 font-mono text-[13px] text-[#496054] truncate"
                        >
                          {showKeyDetails
                            ? aiStatus?.geminiConfigured
                              ? 'Managed via server environment secret (GEMINI_API_KEY)'
                              : 'Set GEMINI_API_KEY in server secrets'
                            : aiStatus?.geminiConfigured
                              ? '••••••••••••••••••••••••••••••••'
                              : 'Not set'}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowKeyDetails((prev) => !prev)}
                          aria-label={
                            showKeyDetails ? 'Hide key source details' : 'Show key source details'
                          }
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white text-[#496054] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22]"
                        >
                          {showKeyDetails ? (
                            <EyeOff className="h-4 w-4" strokeWidth={1.65} />
                          ) : (
                            <Eye className="h-4 w-4" strokeWidth={1.65} />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-4 pt-1 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-[12.5px] text-[#687D72]">
                        Selections apply on the backend for the active server session.
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleTestAiConnection}
                          disabled={testingAi}
                          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13.5px] font-medium text-[#172B22] transition-colors hover:bg-[#F4F7F1] disabled:opacity-60"
                        >
                          {testingAi && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Test connection
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveAiConfig}
                          disabled={savingAi}
                          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1B3B2C] disabled:opacity-60"
                        >
                          {savingAi && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Save configuration
                        </button>
                      </div>
                    </div>

                    {(saveAiNotice || testAiResult) && (
                      <div className="space-y-2.5">
                        {saveAiNotice && (
                          <div
                            role="status"
                            className={`rounded-lg border px-4 py-3 text-[13px] ${
                              saveAiNotice.ok
                                ? 'border-[#CFDACA] bg-[#E9F0E6] text-[#1C3D2E]'
                                : 'border-[#E6D5D5] bg-[#FBF6F6] text-[#5E3333]'
                            }`}
                          >
                            {saveAiNotice.text}
                          </div>
                        )}
                        {testAiResult && (
                          <div
                            role="status"
                            className={`rounded-lg border px-4 py-3 text-[13px] ${
                              testAiResult.ok
                                ? 'border-[#CFDACA] bg-[#E9F0E6] text-[#1C3D2E]'
                                : 'border-[#E6D5D5] bg-[#FBF6F6] text-[#5E3333]'
                            }`}
                          >
                            {testAiResult.text}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {/* 6. ABOUT */}
          <section id="settings-about" className="calm-card rounded-xl p-6 sm:p-7 scroll-mt-28 space-y-4">
            <div className="border-b border-[#EFF3ED] pb-5">
              <h2 className="font-display text-[17px] font-semibold text-[#172B22]">About</h2>
              <p className="mt-1 text-[13.5px] text-[#687D72]">
                Version details, guides, and support information.
              </p>
            </div>

            <div className="divide-y divide-[#EFF3ED]">
              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-[14px] font-medium text-[#172B22]">AgentBridge version</span>
                <span className="font-mono text-[13px] text-[#496054] tabular-nums">
                  1.0.0 · Preview
                </span>
              </div>

              <button
                type="button"
                onClick={() => setInfoModal('docs')}
                className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:text-[#244D3A]"
              >
                <span className="flex items-center gap-2.5 text-[14px] font-medium text-[#172B22]">
                  <BookOpen className="h-4 w-4 text-[#687D72]" strokeWidth={1.65} />
                  Documentation
                </span>
                <span className="inline-flex items-center gap-1 text-[13px] text-[#687D72]">
                  Read guide
                  <ChevronRight className="h-4 w-4" />
                </span>
              </button>

              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-[14px] font-medium text-[#172B22]">GitHub repository</span>
                <span className="text-[13px] text-[#687D72]">Not linked yet</span>
              </div>

              <button
                type="button"
                onClick={() => setInfoModal('support')}
                className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:text-[#244D3A]"
              >
                <span className="flex items-center gap-2.5 text-[14px] font-medium text-[#172B22]">
                  <HelpCircle className="h-4 w-4 text-[#687D72]" strokeWidth={1.65} />
                  Help and support
                </span>
                <span className="inline-flex items-center gap-1 text-[13px] text-[#687D72]">
                  View FAQ
                  <ChevronRight className="h-4 w-4" />
                </span>
              </button>
            </div>
          </section>

          {/* 7. DANGER ZONE (kept separate from Logout in navigation) */}
          <section
            id="settings-danger"
            className="rounded-xl border border-[#E6D5D5] bg-[#FBF6F6] p-6 sm:p-7 scroll-mt-28 space-y-5"
          >
            <div className="border-b border-[#E6D5D5] pb-4">
              <h2 className="font-display text-[17px] font-semibold text-[#5E3333]">
                Danger zone
              </h2>
              <p className="mt-1 text-[13.5px] text-[#6B3A3A]">
                Destructive actions require confirmation. Logout stays separate in your navigation menu.
              </p>
            </div>

            <div className="divide-y divide-[#E6D5D5]">
              <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[14px] font-medium text-[#172B22]">
                    Reset local preview workspace
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#687D72]">
                    Clears local demo connections, tasks, permissions, and activity saved in this browser.
                  </p>
                </div>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#D8BDBD] bg-white px-3.5 text-[13px] font-medium text-[#6B3A3A] transition-colors hover:bg-[#F4F1F1] shrink-0 self-start sm:self-center"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset workspace
                  </button>
                ) : (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onResetWorkspace();
                        setConfirmReset(false);
                      }}
                      className="h-9 rounded-lg bg-[#642E2E] px-3.5 text-[13px] font-medium text-white hover:bg-[#7A3B3B]"
                    >
                      Confirm reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="h-9 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#496054] hover:bg-[#F4F7F1]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[14px] font-medium text-[#5E3333]">
                    Delete Account{' '}
                    <span className="ml-1.5 font-normal text-[12.5px] text-[#6B3A3A]">
                      · Not yet connected
                    </span>
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#6B3A3A]">
                    Permanent deletion requires a connected auth backend and will not run in this preview.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteNotice(null);
                    setDeleteDialogOpen(true);
                  }}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[#642E2E] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#7A3B3B] shrink-0 self-start sm:self-center"
                >
                  Delete Account
                </button>
              </div>
            </div>

            {deleteNotice && (
              <div
                role="status"
                className="rounded-lg border border-[#D8BDBD] bg-white px-4 py-3 text-[13px] leading-relaxed text-[#5E3333]"
              >
                {deleteNotice}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Delete account confirmation dialog */}
      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete your AgentBridge account?"
        description="Permanent account deletion is not yet connected to a live auth backend."
        consequences={[
          'When connected, your account credentials and sign-in access will be permanently removed.',
          'Your profile details, preferences, and saved workspace state will be erased.',
          'All connected agent permissions will be revoked immediately.',
        ]}
        confirmLabel={deleteBusy ? 'Checking...' : 'Check status'}
        cancelLabel="Cancel"
        variant="danger"
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteAccount}
        onCancel={() => setDeleteDialogOpen(false)}
      />

      {/* Documentation / Help modal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
        >
          <div
            className="fixed inset-0 bg-[#172B22]/30 backdrop-blur-[2px]"
            onClick={() => setInfoModal(null)}
            aria-hidden="true"
          />
          <div className="ab-dialog-enter relative w-full max-w-lg rounded-2xl border border-[#DCE5D8] bg-white p-6 sm:p-7 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EFF3ED] pb-4">
              <h3
                id="settings-modal-title"
                className="font-display text-[19px] font-semibold text-[#172B22]"
              >
                {infoModal === 'docs' ? 'AgentBridge quickstart guide' : 'Help and support'}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-[#687D72] hover:bg-[#F4F7F1] hover:text-[#172B22]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {infoModal === 'docs' ? (
              <div className="mt-5 space-y-4 text-[14px] leading-relaxed text-[#496054]">
                <div>
                  <p className="font-semibold text-[#172B22]">1. Supabase authentication</p>
                  <p className="mt-1">
                    Login, email verification, sessions, and password reset use Supabase Auth. Permanent account deletion remains unavailable because no secure deletion endpoint is configured.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#172B22]">2. Approve permissions explicitly</p>
                  <p className="mt-1">
                    Nothing is shared automatically. Review every cross-agent request in Trust Center before approving, and revoke permissions anytime.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#172B22]">3. Keep API keys on the server</p>
                  <p className="mt-1">
                    Model requests run strictly through the backend server using environment secrets, never in browser code or storage.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-4 text-[14px] leading-relaxed text-[#496054]">
                <div>
                  <p className="font-semibold text-[#172B22]">
                    Why is account deletion unavailable?
                  </p>
                  <p className="mt-1">
                    Supabase Auth handles login and password changes. Permanent deletion needs a privileged server endpoint, which is not configured; AgentBridge will not simulate success.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#172B22]">Where are my preferences stored?</p>
                  <p className="mt-1">
                    Display profile details, theme, privacy toggles, and notification choices save in your browser. AI model settings live on the backend server session.
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="h-9 rounded-lg bg-[#244D3A] px-4 text-[13.5px] font-medium text-white hover:bg-[#1B3B2C]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
