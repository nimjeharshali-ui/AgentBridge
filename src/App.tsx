import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ActivityView } from './components/ActivityView';
import { AgentDetailDrawer } from './components/AgentDetailDrawer';
import { AgentProfilePage } from './components/AgentProfilePage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { LoginPage } from './components/auth/LoginPage';
import { PasswordResetPage } from './components/auth/PasswordResetPage';
import { SignUpPage } from './components/auth/SignUpPage';
import { VerifyEmailPage } from './components/auth/VerifyEmailPage';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ConnectionsView } from './components/ConnectionsView';
import { DiscoverAgentsView } from './components/DiscoverAgentsView';
import { EditProfilePage } from './components/EditProfilePage';
import { HomeView } from './components/HomeView';
import { LandingPage } from './components/LandingPage';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TasksView } from './components/TasksView';
import { TopBar } from './components/TopBar';
import { TrustCenterView } from './components/TrustCenterView';
import { UniversalResultsView } from './components/UniversalResultsView';
import { INITIAL_AGENTS, INITIAL_USER_PROFILE } from './data/seedData';
import { signOutSession } from './services/authService';
import { executeTaskWithConsent } from './services/taskExecutionService';
import {
  loadWorkspaceSnapshot,
  syncWorkspaceActivityEvents,
  syncWorkspaceAgents,
  syncWorkspacePermissionRequests,
  syncWorkspaceTasks,
} from './services/workspaceTaskStore';
import type {
  ActivityEvent,
  Agent,
  AgentPermissionRequest,
  AppRoute,
  NavPage,
  NotificationItem,
  TaskCreationPayload,
  UserProfile,
  UserTask,
} from './types/agentBridge';
import {
  getAgentIdFromPathname,
  getPathForRoute,
  getResultTaskIdFromPathname,
  getRouteFromPathname,
  isNavPage,
} from './utils/routes';
import { supabase } from './utils/supabase';
import {
  createPermissionRequestsForTask,
  createTaskFromPrompt,
  createTaskRequestFromPrompt,
} from './utils/taskPlanner';

const STORAGE_KEY = 'agentbridge_ux_v4';

interface PersistedState {
  agents: Agent[];
  tasks: UserTask[];
  permissionRequests: AgentPermissionRequest[];
  activities: ActivityEvent[];
  notifications: NotificationItem[];
  user: UserProfile;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.agents)) {
        const mergedAgents = parsed.agents.map((saved) => {
          const seed = INITIAL_AGENTS.find((a) => a.id === saved.id);
          return seed
            ? {
                ...seed,
                ...saved,
                connected: false,
                connectionStatus: 'never' as const,
                connectedAt: null,
                lastCommunication: null,
                lastUsed: null,
                capabilities: saved.capabilities ?? seed.capabilities,
                origin: saved.origin ?? seed.origin,
                listingType: saved.listingType ?? seed.listingType,
              }
            : {
                ...saved,
                connected: false,
                connectionStatus: 'never' as const,
                connectedAt: null,
                lastCommunication: null,
                lastUsed: null,
              };
        });
        return {
          agents: mergedAgents,
          tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
          permissionRequests: Array.isArray(parsed.permissionRequests)
            ? parsed.permissionRequests
            : [],
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          user: parsed.user
            ? {
                ...INITIAL_USER_PROFILE,
                ...parsed.user,
                name:
                  parsed.user.name === 'Clara Bennett'
                    ? INITIAL_USER_PROFILE.name
                    : parsed.user.name,
                email:
                  parsed.user.email === 'clara@northfieldstudio.co'
                    ? INITIAL_USER_PROFILE.email
                    : parsed.user.email,
                username:
                  parsed.user.username === 'clarabennett'
                    ? INITIAL_USER_PROFILE.username
                    : parsed.user.username ?? INITIAL_USER_PROFILE.username,
                avatarUrl: parsed.user.avatarUrl?.includes('avatar_user_profile_')
                  ? ''
                  : parsed.user.avatarUrl ?? '',
                appearance: {
                  ...INITIAL_USER_PROFILE.appearance,
                  ...(parsed.user.appearance ?? {}),
                },
                notifications: {
                  ...INITIAL_USER_PROFILE.notifications,
                  ...(parsed.user.notifications ?? {}),
                },
                preferences: {
                  ...INITIAL_USER_PROFILE.preferences,
                  ...(parsed.user.preferences ?? {}),
                },
              }
            : INITIAL_USER_PROFILE,
        };
      }
    }
  } catch {
    // Fallback to clean first-time state if localStorage is unavailable or malformed.
  }

  // Honest first-time user experience: zero fake connections, tasks, permissions, or alerts.
  return {
    agents: INITIAL_AGENTS,
    tasks: [],
    permissionRequests: [],
    activities: [],
    notifications: [],
    user: INITIAL_USER_PROFILE,
  };
}

function nowTimeString(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function App() {
  const initial = loadInitialState();

  const initialRoute = getRouteFromPathname(window.location.pathname);

  const [route, setRoute] = useState<AppRoute>(initialRoute);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string>('');
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutNotice, setLogoutNotice] = useState<string | null>(null);
  const [cloudOwnerId, setCloudOwnerId] = useState<string | null>(null);
  const [cloudTasksLoading, setCloudTasksLoading] = useState(false);
  const [cloudStorageNotice, setCloudStorageNotice] = useState<string | null>(null);

  const currentPage: NavPage = isNavPage(route) ? route : 'home';

  const [agents, setAgents] = useState<Agent[]>(initial.agents);
  const [tasks, setTasks] = useState<UserTask[]>(initial.tasks);
  const [permissionRequests, setPermissionRequests] = useState<AgentPermissionRequest[]>(
    initial.permissionRequests
  );
  const [activeTaskId, setActiveTaskId] = useState<string | null>(initial.tasks[0]?.id ?? null);
  const [activities, setActivities] = useState<ActivityEvent[]>(initial.activities);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initial.notifications);
  const [user, setUser] = useState<UserProfile>(initial.user);

  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [activeProfileAgentId, setActiveProfileAgentId] = useState<string | null>(
    () => getAgentIdFromPathname(window.location.pathname)
  );
  const [activeResultTaskId, setActiveResultTaskId] = useState<string | null>(
    () => getResultTaskIdFromPathname(window.location.pathname)
  );
  const [isRunningTask, setIsRunningTask] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [homeDraft, setHomeDraft] = useState<TaskCreationPayload | null>(null);

  const timersRef = useRef<number[]>([]);
  const cancelledTaskIdsRef = useRef<Set<string>>(new Set());
  const lastSyncedTasksRef = useRef<UserTask[]>(tasks);
  const lastSyncedAgentsRef = useRef<Agent[]>(agents);
  const lastSyncedPermsRef = useRef<AgentPermissionRequest[]>(permissionRequests);
  const lastSyncedEventsRef = useRef<ActivityEvent[]>(activities);
  const taskSyncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const agentsSyncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const permsSyncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const eventsSyncQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let loadingUserId: string | null = null;
    let activeSessionUserId: string | null = null;

    const loadForUser = async (userId: string) => {
      if (!active || activeSessionUserId !== userId) return;
      if (loadingUserId === userId) return;
      loadingUserId = userId;
      setCloudOwnerId(null);
      setCloudTasksLoading(true);
      try {
        const snapshot = await loadWorkspaceSnapshot(userId);
        if (!active || activeSessionUserId !== userId) return;
        const mergedAgents = [
          ...INITIAL_AGENTS,
          ...snapshot.publishedAgents.filter(
            (pub) => !INITIAL_AGENTS.some((seed) => seed.id === pub.id)
          ),
        ];
        setTasks(snapshot.tasks);
        setAgents(mergedAgents);
        setPermissionRequests(snapshot.permissionRequests);
        setActivities(snapshot.activityEvents);
        lastSyncedTasksRef.current = snapshot.tasks;
        lastSyncedAgentsRef.current = mergedAgents;
        lastSyncedPermsRef.current = snapshot.permissionRequests;
        lastSyncedEventsRef.current = snapshot.activityEvents;
        setCloudOwnerId(userId);
        setCloudStorageNotice(null);
      } catch (error) {
        if (!active || activeSessionUserId !== userId) return;
        loadingUserId = null;
        setCloudStorageNotice(
          error instanceof Error ? error.message : 'Could not load workspace data from Supabase.'
        );
      } finally {
        if (active && activeSessionUserId === userId) {
          setCloudTasksLoading(false);
        }
      }
    };

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user.id) {
        const userId = session.user.id;
        activeSessionUserId = userId;
        window.setTimeout(() => {
          if (activeSessionUserId === userId) void loadForUser(userId);
        }, 0);
      } else {
        activeSessionUserId = null;
        loadingUserId = null;
        setCloudOwnerId(null);
        setCloudTasksLoading(false);
        if (event === 'SIGNED_OUT') {
          setTasks([]);
          setPermissionRequests([]);
          setActivities([]);
          setNotifications([]);
          setAgents(INITIAL_AGENTS);
          setUser(INITIAL_USER_PROFILE);
          lastSyncedTasksRef.current = [];
          lastSyncedAgentsRef.current = INITIAL_AGENTS;
          lastSyncedPermsRef.current = [];
          lastSyncedEventsRef.current = [];
          setCloudStorageNotice(null);
        }
      }
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setCloudStorageNotice(`Could not check the Supabase session: ${error.message}`);
      } else if (data.session?.user.id) {
        activeSessionUserId = data.session.user.id;
        void loadForUser(data.session.user.id);
      } else {
        activeSessionUserId = null;
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!cloudOwnerId) return;
    const previousTasks = lastSyncedTasksRef.current;
    lastSyncedTasksRef.current = tasks;
    const sync = taskSyncQueueRef.current
      .catch(() => undefined)
      .then(() => syncWorkspaceTasks(cloudOwnerId, tasks, previousTasks));
    taskSyncQueueRef.current = sync;
    void sync
      .then(() => setCloudStorageNotice(null))
      .catch((error: unknown) => {
        setCloudStorageNotice(
          error instanceof Error ? error.message : 'Could not save tasks to Supabase.'
        );
      });
  }, [tasks, cloudOwnerId]);

  useEffect(() => {
    if (!cloudOwnerId) return;
    const previousAgents = lastSyncedAgentsRef.current;
    lastSyncedAgentsRef.current = agents;
    const sync = agentsSyncQueueRef.current
      .catch(() => undefined)
      .then(() => syncWorkspaceAgents(cloudOwnerId, agents, previousAgents));
    agentsSyncQueueRef.current = sync;
    void sync.catch((error: unknown) => {
      setCloudStorageNotice(
        error instanceof Error ? error.message : 'Could not save discovered agents to Supabase.'
      );
    });
  }, [agents, cloudOwnerId]);

  useEffect(() => {
    if (!cloudOwnerId) return;
    const previousPerms = lastSyncedPermsRef.current;
    lastSyncedPermsRef.current = permissionRequests;
    const sync = permsSyncQueueRef.current
      .catch(() => undefined)
      .then(() =>
        syncWorkspacePermissionRequests(cloudOwnerId, permissionRequests, previousPerms)
      );
    permsSyncQueueRef.current = sync;
    void sync.catch((error: unknown) => {
      setCloudStorageNotice(
        error instanceof Error ? error.message : 'Could not save permission records to Supabase.'
      );
    });
  }, [permissionRequests, cloudOwnerId]);

  useEffect(() => {
    if (!cloudOwnerId) return;
    const previousEvents = lastSyncedEventsRef.current;
    lastSyncedEventsRef.current = activities;
    const sync = eventsSyncQueueRef.current
      .catch(() => undefined)
      .then(() => syncWorkspaceActivityEvents(cloudOwnerId, activities, previousEvents));
    eventsSyncQueueRef.current = sync;
    void sync.catch((error: unknown) => {
      setCloudStorageNotice(
        error instanceof Error ? error.message : 'Could not save activity timeline to Supabase.'
      );
    });
  }, [activities, cloudOwnerId]);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        agents,
        tasks,
        permissionRequests,
        activities,
        notifications,
        user,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors.
    }
  }, [agents, tasks, permissionRequests, activities, notifications, user]);

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const mode = user.appearance?.themeMode ?? 'light';
      const resolved =
        mode === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : mode;
      root.dataset.theme = resolved;
      root.dataset.accent = user.appearance?.accentColor ?? 'forest';
    };

    applyTheme();

    if ((user.appearance?.themeMode ?? 'light') === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [user.appearance?.themeMode, user.appearance?.accentColor]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(getRouteFromPathname(window.location.pathname));
      setActiveProfileAgentId(getAgentIdFromPathname(window.location.pathname));
      setActiveResultTaskId(getResultTaskIdFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    const id = window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
    timersRef.current.push(id);
  };

  const addActivity = (entry: Omit<ActivityEvent, 'id' | 'timestamp' | 'dateGroup'>) => {
    if (!user.saveActivityHistory) return;
    const newEntry: ActivityEvent = {
      ...entry,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowTimeString(),
      dateGroup: 'Today',
    };
    setActivities((prev) => [newEntry, ...prev]);
  };

  const addNotification = (
    title: string,
    message: string,
    targetPage: NavPage,
    category?: 'connectionRequests' | 'taskCompletion' | 'agentActivity' | 'agentErrors'
  ) => {
    if (category && !user.notifications[category]) return;
    const item: NotificationItem = {
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      message,
      timeAgo: 'Just now',
      read: false,
      targetPage,
    };
    setNotifications((prev) => [item, ...prev].slice(0, 12));
  };

  const navigateRoute = (nextRoute: AppRoute) => {
    const targetPath = getPathForRoute(nextRoute);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    if (nextRoute !== 'login') {
      setLogoutNotice(null);
    }
    setActiveProfileAgentId(null);
    if (nextRoute !== 'results') {
      setActiveResultTaskId(null);
    }
    setRoute(nextRoute);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigate = (page: NavPage) => {
    navigateRoute(page);
  };

  const handleViewResults = (taskId: string) => {
    const resultsPath = `/results/${encodeURIComponent(taskId)}`;
    if (window.location.pathname !== resultsPath) {
      window.history.pushState({}, '', resultsPath);
    }
    setActiveTaskId(taskId);
    setActiveResultTaskId(taskId);
    setActiveProfileAgentId(null);
    setRoute('results');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenAgentProfile = (agent: Agent) => {
    const profilePath = `/agents/${encodeURIComponent(agent.id)}`;
    if (window.location.pathname !== profilePath) {
      window.history.pushState({}, '', profilePath);
    }
    setActiveProfileAgentId(agent.id);
    setRoute('discover');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
    addActivity({
      type: 'Agent discovered',
      title: 'Agent discovered',
      description: `Opened full profile for ${agent.name}.`,
      agents: [agent.name],
      status: 'Recorded',
      details: `${agent.name} (${agent.origin}) — ${agent.whatItDoes}`,
      isDemo: agent.listingType === 'demo',
    });
  };

  const handleRequestAgentConnection = (agentId: string) => {
    const target = agents.find((a) => a.id === agentId);
    if (!target || target.connected) return;
    const timestamp = `Today, ${nowTimeString()}`;

    setAgents((prev) =>
      prev.map((a) =>
        a.id === agentId ? { ...a, connectionStatus: 'pending' } : a
      )
    );

    const alreadyPending = permissionRequests.some(
      (r) => r.destinationAgentId === agentId && r.status === 'pending'
    );

    if (!alreadyPending) {
      const req: AgentPermissionRequest = {
        id: `perm-${Date.now()}-profile`,
        taskId: '',
        taskTitle: `Connect ${target.name}`,
        requestingAgentId: 'workspace',
        requestingAgentName: 'Your workspace',
        destinationAgentId: target.id,
        destinationAgentName: target.name,
        destinationOrigin: target.origin,
        purpose: `Connect ${target.name} so it can help with approved ${target.category.toLowerCase()} tasks.`,
        usageSummary: `Uses only details you include in an approved task to return a draft (${target.resultProvided.toLowerCase()}) inside My Tasks. Never acts externally without you.`,
        requestedCapabilities: target.capabilities.slice(0, 2),
        informationShared: `Only details you choose to share for a task: ${target.infoNeeded.toLowerCase()}. Nothing is shared automatically.`,
        status: 'pending',
        createdAt: timestamp,
        isDemo: target.listingType === 'demo',
      };
      setPermissionRequests((prev) => [req, ...prev]);
    }

    addActivity({
      type: 'Connection requested',
      title: 'Connection requested',
      description: `Requested permission to connect ${target.name}.`,
      agents: [target.name],
      status: 'Pending',
      details: `Waiting for your approval in Trust Center before ${target.name} (${target.origin}) can connect.`,
      isDemo: target.listingType === 'demo',
    });

    addNotification(
      'Permission review needed',
      `Review your connection request for ${target.name} in Trust Center.`,
      'trust',
      'connectionRequests'
    );

    showToast('Connection requested — review in Trust Center');
  };

  const handleConfirmLogout = async () => {
    setLogoutBusy(true);
    try {
      const result = await signOutSession();
      if (!result.ok) {
        showToast(result.message);
        return;
      }
      setLogoutDialogOpen(false);
      setSelectedAgentId(null);
      setLogoutNotice(result.message);
      const loginPath = getPathForRoute('login');
      if (window.location.pathname !== loginPath) {
        window.history.pushState({}, '', loginPath);
      }
      setRoute('login');
      window.scrollTo({ top: 0, behavior: 'auto' });
      showToast('Logged out');
    } finally {
      setLogoutBusy(false);
    }
  };

  const handleConnectAgent = (agentId: string) => {
    const target = agents.find((a) => a.id === agentId);
    if (!target) return;
    showToast(
      target.listingType === 'demo'
        ? 'Demo listings do not establish network connections'
        : 'Published listing found; a live connection transport is not configured'
    );
  };

  const handleDisconnectAgent = (agentId: string) => {
    const target = agents.find((a) => a.id === agentId);
    if (!target) return;

    setAgents((prev) =>
      prev.map((a) =>
        a.id === agentId
          ? {
              ...a,
              connected: false,
              connectionStatus: 'disconnected',
              paused: false,
              connectedAt: null,
            }
          : a
      )
    );

    addActivity({
      type: 'Permission rejected',
      title: 'Connection disconnected',
      description: `Stopped access for ${target.name}.`,
      agents: [target.name],
      status: 'Removed',
      details: `${target.name} (${target.origin}) can no longer access information from your workspace.`,
      isDemo: true,
    });

    showToast(`Disconnected ${target.name}`);
  };

  const handleDeclinePending = (agentId: string) => {
    const target = agents.find((a) => a.id === agentId);
    if (!target) return;

    setAgents((prev) =>
      prev.map((a) =>
        a.id === agentId
          ? {
              ...a,
              connected: false,
              connectionStatus: 'never',
            }
          : a
      )
    );

    setTasks((prev) =>
      prev.map((t) =>
        t.status === 'awaiting_approval'
          ? {
              ...t,
              steps: t.steps.map((s) =>
                s.agentId === agentId ? { ...s, approved: false } : s
              ),
            }
          : t
      )
    );

    showToast(`Declined request from ${target.name}`);
  };

  const handleToggleConnect = (agentId: string) => {
    const target = agents.find((a) => a.id === agentId);
    if (!target) return;
    if (target.connected) {
      handleDisconnectAgent(agentId);
    } else {
      handleConnectAgent(agentId);
    }
  };

  const handleTogglePause = (agentId: string) => {
    const target = agents.find((a) => a.id === agentId);
    if (!target) return;
    if (!target.connected) {
      showToast('This listing has no verified live connection to pause');
      return;
    }
    const nextPaused = !target.paused;

    setAgents((prev) =>
      prev.map((a) => (a.id === agentId ? { ...a, paused: nextPaused } : a))
    );

    addActivity({
      type: 'Connection',
      title: nextPaused ? `Paused ${target.name}` : `Resumed ${target.name}`,
      description: nextPaused
        ? 'Temporarily paused without deleting your preferences.'
        : 'Restored connection with your saved permissions.',
      agents: [target.name],
      status: nextPaused ? 'Paused' : 'Connected',
      details: nextPaused
        ? `${target.name} is paused until you choose Resume.`
        : `${target.name} is ready to help with approved tasks again.`,
      isDemo: true,
    });

    showToast(nextPaused ? `Paused ${target.name}` : `Resumed ${target.name}`);
  };

  const handleTogglePermission = (agentId: string, permissionId: string) => {
    const target = agents.find((a) => a.id === agentId);
    if (!target || !target.connected) return;
    const perm = target.permissions.find((p) => p.id === permissionId);
    if (!perm) return;
    const nextEnabled = !perm.enabled;

    setAgents((prev) =>
      prev.map((a) =>
        a.id === agentId
          ? {
              ...a,
              permissions: a.permissions.map((p) =>
                p.id === permissionId ? { ...p, enabled: nextEnabled } : p
              ),
            }
          : a
      )
    );

    addActivity({
      type: 'Permission',
      title: `Updated ${target.name} permission`,
      description: `${nextEnabled ? 'Allowed' : 'Turned off'} "${perm.label}".`,
      agents: [target.name],
      status: 'Updated',
      details: perm.description,
      isDemo: true,
    });
  };

  const handleFindAgentsForTask = (
    prompt: string,
    payload?: TaskCreationPayload
  ) => {
    const isDemo = payload?.demo === true;
    const newTask = isDemo
      ? createTaskFromPrompt(prompt, agents, payload)
      : createTaskRequestFromPrompt(prompt, agents, payload);
    const newPermissionReqs = isDemo
      ? createPermissionRequestsForTask(newTask, agents)
      : [];
    const suggestedIds = new Set(
      isDemo && newPermissionReqs.length > 0
        ? newTask.steps.map((s) => s.agentId)
        : []
    );

    // Mark suggested agents that are not yet connected as honest Pending connection requests.
    setAgents((prev) =>
      prev.map((a) =>
        suggestedIds.has(a.id) && !a.connected
          ? { ...a, connectionStatus: 'pending' }
          : a
      )
    );

    setTasks((prev) => [newTask, ...prev]);

    addActivity({
      type: 'Task created',
      title: 'Task created',
      description: `Created "${newTask.title}"${newTask.category ? ` in ${newTask.category}` : ''}.`,
      agents: ['Your workspace'],
      status: 'Recorded',
      details: `Task prompt: "${newTask.prompt}".${newTask.deadline ? ` Target deadline: ${newTask.deadline}.` : ''}`,
      isDemo: newTask.isDemo,
    });

    if (newPermissionReqs.length > 0) {
      setPermissionRequests((prev) => [...newPermissionReqs, ...prev]);
      newPermissionReqs.forEach((req) => {
        addActivity({
          type: 'Connection requested',
          title: 'Connection requested',
          description: `${req.requestingAgentName} asked to contact ${req.destinationAgentName}.`,
          agents: [req.requestingAgentName, req.destinationAgentName],
          status: 'Pending',
          details: `Purpose: ${req.purpose} Nothing is shared until you approve in Trust Center.`,
          isDemo: true,
        });
      });
    } else if (newTask.matchedAgentIds?.length) {
      const matchedAgents = agents.filter((agent) =>
        newTask.matchedAgentIds?.includes(agent.id)
      );
      addActivity({
        type: 'Agent discovered',
        title: 'Published capability matches found',
        description: `Found ${matchedAgents.length} published listing(s) with matching manifest capabilities.`,
        agents: matchedAgents.map((agent) => agent.name),
        status: 'Recorded',
        details: 'Listings are not connected. No task prompt or personal data was sent to them.',
        isDemo: false,
      });
    }

    setActiveTaskId(newTask.id);
    if (newPermissionReqs.length > 0) {
      addNotification(
        'Permission review needed',
        `Review demo permission requests for "${newTask.title}" in Trust Center.`,
        'trust',
        'connectionRequests'
      );
    }
    navigate(isDemo && newPermissionReqs.length > 0 ? 'trust' : 'tasks');
    showToast(
      isDemo
        ? newPermissionReqs.length > 0
          ? 'Review demo permissions in Trust Center'
          : 'Demo task is ready'
        : newTask.matchedAgentIds?.length
          ? 'Task ready; published matches are not connected'
          : 'Task ready; no published capability match found'
    );
  };

  const handleSetTaskDataSharingConsent = (taskId: string, consent: boolean) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? {
              ...task,
              dataSharingConsent: consent,
              consentRecordedAt: consent ? new Date().toISOString() : undefined,
            }
          : task
      )
    );
  };

  const handleApprovePermissionRequest = (requestId: string) => {
    const req = permissionRequests.find((r) => r.id === requestId);
    if (!req) return;
    const timestamp = `Today, ${nowTimeString()}`;

    setPermissionRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: 'approved', decidedAt: timestamp } : r
      )
    );

    const approvedParticipantIds = new Set([
      req.requestingAgentId,
      req.destinationAgentId,
    ]);
    setAgents((prev) =>
      prev.map((agent) =>
        approvedParticipantIds.has(agent.id) && agent.connectionStatus === 'pending'
          ? { ...agent, connected: false, connectionStatus: 'never' }
          : agent
      )
    );

    addActivity({
      type: 'Permission approved',
      title: 'User approved permission',
      description: `Approved the demo permission request from ${req.requestingAgentName} to ${req.destinationAgentName}.`,
      agents: [req.requestingAgentName, req.destinationAgentName],
      status: 'Approved',
      details: `Destination: ${req.destinationOrigin}. Purpose: ${req.purpose} Shared: ${req.informationShared}`,
      isDemo: req.isDemo,
    });

    showToast('Demo permission approved; no agent connection was made');
  };

  const handleRejectPermissionRequest = (requestId: string) => {
    const req = permissionRequests.find((r) => r.id === requestId);
    if (!req) return;
    const timestamp = `Today, ${nowTimeString()}`;

    setPermissionRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: 'rejected', decidedAt: timestamp } : r
      )
    );

    setTasks((prev) =>
      prev.map((t) =>
        t.id === req.taskId
          ? {
              ...t,
              steps: t.steps.map((s) =>
                s.agentId === req.destinationAgentId ? { ...s, approved: false } : s
              ),
            }
          : t
      )
    );

    setAgents((prev) =>
      prev.map((a) =>
        a.id === req.destinationAgentId && !a.connected && a.connectionStatus === 'pending'
          ? { ...a, connectionStatus: 'never' }
          : a
      )
    );

    addActivity({
      type: 'Permission rejected',
      title: 'User rejected permission',
      description: `Blocked ${req.requestingAgentName} from contacting ${req.destinationAgentName}.`,
      agents: [req.requestingAgentName, req.destinationAgentName],
      status: 'Rejected',
      details: `You declined to share information with ${req.destinationAgentName} (${req.destinationOrigin}) for "${req.taskTitle}".`,
      errorHelp: 'If you change your mind later, start a new task or connect the agent directly in Discover Agents.',
      isDemo: req.isDemo,
    });

    showToast(`Rejected request to ${req.destinationAgentName}`);
  };

  const handleRevokePermissionRequest = (requestId: string) => {
    const req = permissionRequests.find((r) => r.id === requestId);
    if (!req) return;
    const timestamp = `Today, ${nowTimeString()}`;

    setPermissionRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: 'revoked', decidedAt: timestamp } : r
      )
    );

    setAgents((prev) =>
      prev.map((a) =>
        a.id === req.destinationAgentId
          ? {
              ...a,
              connected: false,
              connectionStatus: 'disconnected',
              paused: false,
              connectedAt: null,
            }
          : a
      )
    );

    addActivity({
      type: 'Permission rejected',
      title: 'Permission revoked',
      description: `Revoked access between ${req.requestingAgentName} and ${req.destinationAgentName}.`,
      agents: [req.requestingAgentName, req.destinationAgentName],
      status: 'Revoked',
      details: `Previously granted permission for "${req.taskTitle}" was revoked. ${req.destinationAgentName} (${req.destinationOrigin}) is now disconnected.`,
      isDemo: req.isDemo,
    });

    showToast(`Revoked permission for ${req.destinationAgentName}`);
  };

  const handleToggleStepApproval = (taskId: string, stepId: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? {
              ...task,
              steps: task.steps.map((s) =>
                s.id === stepId ? { ...s, approved: !s.approved } : s
              ),
            }
          : task
      )
    );
  };

  const handleCancelTask = (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target || target.status === 'completed' || target.status === 'cancelled') return;

    cancelledTaskIdsRef.current.add(taskId);
    if (target.status === 'running') {
      setIsRunningTask(false);
    }

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: 'cancelled',
              steps: t.steps.map((s) =>
                s.status === 'working' ? { ...s, status: 'waiting' } : s
              ),
            }
          : t
      )
    );

    const stepAgentIds = new Set(target.steps.map((s) => s.agentId));
    setAgents((prev) =>
      prev.map((a) =>
        stepAgentIds.has(a.id) && !a.connected && a.connectionStatus === 'pending'
          ? { ...a, connectionStatus: 'never' }
          : a
      )
    );

    addActivity({
      type: 'Task',
      title: 'Task cancelled',
      description: `Cancelled "${target.title}".`,
      agents: ['Your workspace'],
      status: 'Cancelled',
      details: `You cancelled "${target.title}" before completion. No external agents were contacted.`,
      isDemo: target.isDemo,
    });

    showToast('Task cancelled');
  };

  const handleRetryTask = (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;

    cancelledTaskIdsRef.current.delete(taskId);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: 'awaiting_approval',
              failureReason: undefined,
              steps: t.steps.map((s) => ({ ...s, status: 'waiting' })),
            }
          : t
      )
    );

    setActiveTaskId(taskId);
    addActivity({
      type: 'Task',
      title: 'Task reset for retry',
      description: `Returned "${target.title}" to Pending for your review.`,
      agents: target.steps.map((s) => s.agentName),
      status: 'Pending',
      details: 'Review your selected agents and approve permissions before running again.',
      isDemo: target.isDemo,
    });

    showToast('Task ready to review and retry');
  };

  const handleApproveAndRun = async (taskId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask || isRunningTask) return;

    const approvedSteps = targetTask.steps.filter((s) => s.approved);
    if (approvedSteps.length === 0) return;

    cancelledTaskIdsRef.current.delete(taskId);

    if (!targetTask.isDemo) {
      if (!targetTask.dataSharingConsent) {
        showToast('Consent is required before sharing task details with Gemini');
        return;
      }

      setIsRunningTask(true);
      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId
            ? {
                ...task,
                status: 'running',
                failureReason: undefined,
                steps: task.steps.map((step) => ({
                  ...step,
                  status: step.approved ? 'working' : 'waiting',
                  outputText: '',
                })),
              }
            : task
        )
      );

      try {
        const execution = await executeTaskWithConsent(targetTask);
        if (cancelledTaskIdsRef.current.has(taskId)) return;
        const finishedStep = approvedSteps[0];
        setTasks((prev) =>
          prev.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  status: 'completed',
                  failureReason: undefined,
                  combinedResultTitle: 'Gemini model response (no external agents contacted)',
                  combinedResultSections: [
                    {
                      heading: 'AgentBridge task runtime',
                      body: execution.answer,
                    },
                  ],
                  modelUsed: execution.model,
                  executedAt: execution.executedAt,
                  executionDurationMs: execution.executionDurationMs,
                  liveSourcesQueried: execution.liveSourcesQueried,
                  externalAgentsContacted: execution.externalAgentsContacted,
                  steps: task.steps.map((step) =>
                    step.id === finishedStep.id
                      ? { ...step, status: 'done', outputText: execution.answer }
                      : step
                  ),
                }
              : task
          )
        );
        addActivity({
          type: 'Response received',
          title: 'Model response received',
          description: `Received a model-generated response for "${targetTask.title}".`,
          agents: ['AgentBridge task runtime'],
          status: 'Received',
          details: `Google Gemini (${execution.model}) responded in ${execution.executionDurationMs} ms. No external agents or live sources were contacted.`,
          isDemo: false,
        });
        addActivity({
          type: 'Task completed',
          title: 'Task response ready',
          description: `The model response for "${targetTask.title}" is ready to review.`,
          agents: ['AgentBridge task runtime'],
          status: 'Completed',
          details: `User consent was recorded for sharing the task prompt and details with the configured model provider.`,
          isDemo: false,
        });
        addNotification(
          'Task response ready',
          `Review the model-generated response for "${targetTask.title}".`,
          'results',
          'taskCompletion'
        );
        showToast('Task response is ready');
        handleViewResults(taskId);
      } catch (error) {
        if (cancelledTaskIdsRef.current.has(taskId)) return;
        const message =
          error instanceof Error ? error.message : 'The task runtime request failed.';
        setTasks((prev) =>
          prev.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  status: 'failed',
                  failureReason: message,
                  steps: task.steps.map((step) => ({
                    ...step,
                    status: 'waiting',
                    outputText: '',
                  })),
                }
              : task
          )
        );
        addActivity({
          type: 'Communication failed',
          title: 'Task runtime request failed',
          description: `Could not complete "${targetTask.title}".`,
          agents: ['AgentBridge task runtime'],
          status: 'Failed',
          details: message,
          errorHelp: 'Check Supabase sign-in and the server-side Gemini configuration, then retry.',
          isDemo: false,
        });
        showToast(message);
      } finally {
        setIsRunningTask(false);
      }
      return;
    }

    addActivity({
      type: 'Connection',
      title: `Started ${approvedSteps.length} demo ${approvedSteps.length === 1 ? 'step' : 'steps'}`,
      description: `Started the local demo preview for "${targetTask.title}".`,
      agents: approvedSteps.map((s) => s.agentName),
      status: 'Approved',
      details: 'This simulated preview does not connect to agents, send task data, or contact external services.',
      isDemo: true,
    });

    setIsRunningTask(true);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: 'running',
              steps: t.steps.map((s) => ({ ...s, status: 'waiting' })),
            }
          : t
      )
    );

    approvedSteps.forEach((step, idx) => {
      const startTimer = window.setTimeout(() => {
        if (cancelledTaskIdsRef.current.has(taskId)) return;
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId && t.status !== 'cancelled'
              ? {
                  ...t,
                  steps: t.steps.map((s) =>
                    s.id === step.id ? { ...s, status: 'working' } : s
                  ),
                }
              : t
          )
        );
        addActivity({
          type: 'Request sent',
          title: 'Request sent',
          description: `Sent task details to ${step.agentName}.`,
          agents: [step.agentName],
          status: 'Sent',
          details: `Requested role: "${step.role}". Input shared: ${step.infoNeeded}.`,
          isDemo: true,
        });
      }, idx * 750);

      const doneTimer = window.setTimeout(() => {
        if (cancelledTaskIdsRef.current.has(taskId)) return;
        const isLast = idx === approvedSteps.length - 1;
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId && t.status !== 'cancelled'
              ? {
                  ...t,
                  status: isLast ? 'completed' : 'running',
                  steps: t.steps.map((s) =>
                    s.id === step.id ? { ...s, status: 'done' } : s
                  ),
                }
              : t
          )
        );

        addActivity({
          type: 'Response received',
          title: 'Response received',
          description: `Received result from ${step.agentName}.`,
          agents: [step.agentName],
          status: 'Received',
          details: step.outputText,
          isDemo: true,
        });

        if (isLast) {
          setIsRunningTask(false);
          addActivity({
            type: 'Task completed',
            title: 'Task completed',
            description: `Combined result ready for "${targetTask.title}".`,
            agents: approvedSteps.map((s) => s.agentName),
            status: 'Completed',
            details: `All approved steps finished for "${targetTask.prompt}". This preview uses demo output—no external bookings or messages were sent.`,
            isDemo: true,
          });
          addNotification(
            'Combined result ready',
            `Your demo result for "${targetTask.title}" is ready to read.`,
            'results',
            'taskCompletion'
          );
          showToast('Combined result is ready');
        }
      }, idx * 750 + 600);

      timersRef.current.push(startTimer, doneTimer);
    });
  };

  const handleClearActivityHistory = () => {
    setActivities([]);
    showToast('Activity history cleared');
  };

  const handleResetWorkspace = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setIsRunningTask(false);
    setAgents(INITIAL_AGENTS);
    setTasks([]);
    setPermissionRequests([]);
    setActiveTaskId(null);
    setActivities([]);
    setNotifications([]);
    setUser(INITIAL_USER_PROFILE);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    showToast('Workspace reset to first-time view');
    navigate('home');
  };

  const selectedAgent = agents.find((a) => a.id === selectedAgentId) ?? null;
  const activeProfileAgent = activeProfileAgentId
    ? agents.find((a) => a.id === activeProfileAgentId) ?? null
    : null;
  const connectedCount = agents.filter((a) => a.connected).length;
  const awaitingApprovalCount = tasks.filter((t) => t.status === 'awaiting_approval').length;
  const pendingPermissionsCount = permissionRequests.filter((r) => r.status === 'pending').length;
  const featuredAgents = agents.filter((a) => a.featuredOnHome).slice(0, 3);
  const currentActiveTaskId = activeTaskId ?? tasks[0]?.id ?? null;
  const pendingRequestCountForActive = currentActiveTaskId
    ? permissionRequests.filter(
        (r) => r.taskId === currentActiveTaskId && r.status === 'pending'
      ).length
    : 0;

  if (route === 'signup') {
    return (
      <SignUpPage
        onNavigateRoute={navigateRoute}
        onSetPendingVerifyEmail={setPendingVerifyEmail}
      />
    );
  }

  if (route === 'login') {
    return <LoginPage onNavigateRoute={navigateRoute} logoutNotice={logoutNotice} />;
  }

  if (route === 'forgot-password') {
    return <ForgotPasswordPage onNavigateRoute={navigateRoute} />;
  }

  if (route === 'verify-email') {
    return (
      <VerifyEmailPage email={pendingVerifyEmail} onNavigateRoute={navigateRoute} />
    );
  }

  if (route === 'reset-password') {
    return <PasswordResetPage onNavigateRoute={navigateRoute} />;
  }

  if (route === 'landing') {
    return (
      <>
        <LandingPage
          agents={agents}
          featuredAgents={featuredAgents}
          tasks={tasks}
          permissionRequests={permissionRequests}
          onNavigateApp={navigate}
          onNavigateRoute={navigateRoute}
          onTryDemoWorkflow={() =>
            handleFindAgentsForTask(
              'Plan a 4-day trip to Lisbon with hotels and train options',
              { prompt: 'Plan a 4-day trip to Lisbon with hotels and train options', demo: true }
            )
          }
          onSelectAgent={(agent) => setSelectedAgentId(agent.id)}
        />

        <AgentDetailDrawer
          agent={selectedAgent}
          onClose={() => setSelectedAgentId(null)}
          onToggleConnect={handleToggleConnect}
          onTogglePermission={handleTogglePermission}
          onTrySamplePrompt={(prompt) =>
            handleFindAgentsForTask(prompt, { prompt, demo: true })
          }
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#244D3A] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-lg shadow-[#172B22]/20"
          >
            <Check className="h-4 w-4 text-[#D6E4D4]" strokeWidth={2.25} />
            <span>{toast}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F1] text-[#172B22]">
      <Sidebar
        currentPage={currentPage}
        onNavigate={navigate}
        connectedCount={connectedCount}
        awaitingApprovalCount={awaitingApprovalCount}
        pendingPermissionsCount={pendingPermissionsCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onRequestLogout={() => setLogoutDialogOpen(true)}
        user={user}
      />

      <div className="lg:pl-[256px] flex min-h-screen flex-col">
        <TopBar
          currentPage={currentPage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={navigate}
          agents={agents}
          activities={activities}
          notifications={notifications}
          onMarkAllNotificationsRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onOpenNotification={(notif) => {
            setNotifications((prev) =>
              prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
            );
            navigate(notif.targetPage);
          }}
          onSelectAgent={(agent) => setSelectedAgentId(agent.id)}
          onRequestLogout={() => setLogoutDialogOpen(true)}
          user={user}
        />

        <main className="flex-1 px-6 py-8 sm:px-10 lg:px-12 lg:py-12">
          {cloudStorageNotice && (
            <div
              role="status"
              className="mx-auto mb-6 max-w-[1080px] rounded-lg border border-[#E7D2D2] bg-[#FBF6F6] px-4 py-3 text-[13px] leading-relaxed text-[#6B3A3A]"
            >
              Supabase task storage is unavailable: {cloudStorageNotice} Tasks remain in this browser and will not sync until the issue is resolved.
            </div>
          )}
          {currentPage === 'home' && (
            <HomeView
              agents={agents}
              tasks={tasks}
              defaultCurrency={user.preferences.currency}
              initialDraft={homeDraft}
              onConsumeDraft={() => setHomeDraft(null)}
              onFindAgentsForTask={handleFindAgentsForTask}
              onSelectAgent={(agent) => setSelectedAgentId(agent.id)}
              onNavigate={navigate}
              onOpenTask={(taskId) => {
                setActiveTaskId(taskId);
                navigate('tasks');
              }}
            />
          )}

          {currentPage === 'discover' &&
            (activeProfileAgent ? (
              <AgentProfilePage
                agent={activeProfileAgent}
                onBack={() => navigate('discover')}
                onRequestConnection={handleRequestAgentConnection}
                onDisconnect={handleDisconnectAgent}
                onTryTask={(samplePrompt, cat) => {
                  setHomeDraft({
                    prompt: samplePrompt,
                    category: cat,
                  });
                  navigate('home');
                  showToast('Example task loaded on Home');
                }}
                onNavigate={navigate}
              />
            ) : (
              <DiscoverAgentsView
                agents={agents}
                onToggleConnect={handleToggleConnect}
                onSelectAgent={handleOpenAgentProfile}
                onAddPublishedAgents={(discovered, manifestUrl) => {
                  setAgents((prev) => {
                    const next = [...prev];
                    for (const incoming of discovered) {
                      const idx = next.findIndex((a) => a.id === incoming.id);
                      if (idx >= 0) {
                        next[idx] = {
                          ...incoming,
                          connected: next[idx].connected,
                          connectionStatus: next[idx].connectionStatus,
                          connectedAt: next[idx].connectedAt,
                          lastUsed: next[idx].lastUsed,
                          lastCommunication: next[idx].lastCommunication,
                        };
                      } else {
                        next.unshift(incoming);
                      }
                    }
                    return next;
                  });
                  addActivity({
                    type: 'Agent discovered',
                    title: 'Published Open Agentic Web network verified',
                    description: `Loaded ${discovered.map((d) => d.name).join(', ')} from ${manifestUrl}.`,
                    agents: discovered.map((d) => d.name),
                    status: 'Recorded',
                    details: `Fetched public manifest and validated network schema directly via browser CORS. No API keys or cookies were sent.`,
                    isDemo: false,
                  });
                  showToast(
                    `Added ${discovered.length} published ${discovered.length === 1 ? 'agent' : 'agents'}`
                  );
                }}
                onRemovePublishedAgent={(agentId) => {
                  const target = agents.find((a) => a.id === agentId && a.listingType === 'published');
                  if (!target) return;
                  setAgents((prev) => prev.filter((a) => a.id !== agentId));
                  addActivity({
                    type: 'Agent discovered',
                    title: 'Published agent removed',
                    description: `Removed ${target.name} from your workspace catalog.`,
                    agents: [target.name],
                    status: 'Removed',
                    details: `Removed discovered listing ${target.name} (${target.origin}).`,
                    isDemo: false,
                  });
                  showToast(`Removed ${target.name}`);
                }}
              />
            ))}

          {currentPage === 'connections' && (
            <ConnectionsView
              agents={agents}
              onViewProfile={handleOpenAgentProfile}
              onApproveConnection={handleConnectAgent}
              onDeclinePending={handleDeclinePending}
              onDisconnect={handleDisconnectAgent}
              onReconnect={handleConnectAgent}
              onNavigate={navigate}
            />
          )}

          {currentPage === 'tasks' && (
            <TasksView
              tasks={tasks}
              activeTaskId={activeTaskId}
              agents={agents}
              permissionRequests={permissionRequests}
              pendingRequestCountForActive={pendingRequestCountForActive}
              isRunning={isRunningTask}
              onSelectTask={setActiveTaskId}
              onToggleStepApproval={handleToggleStepApproval}
              onSetTaskDataSharingConsent={handleSetTaskDataSharingConsent}
              onApproveAndRun={handleApproveAndRun}
              onCancelTask={handleCancelTask}
              onRetryTask={handleRetryTask}
              onViewResults={handleViewResults}
              onSelectAgent={(agent) => setSelectedAgentId(agent.id)}
              onNavigate={navigate}
            />
          )}

          {currentPage === 'results' && (
            <UniversalResultsView
              tasks={tasks}
              taskId={activeResultTaskId ?? activeTaskId}
              tasksLoading={cloudTasksLoading}
              agents={agents}
              permissionRequests={permissionRequests}
              defaultCurrency={user.preferences.currency}
              onSelectTask={(nextId) => handleViewResults(nextId)}
              onSelectAgent={(agent) => setSelectedAgentId(agent.id)}
              onEditTripPreferences={(task) => {
                setHomeDraft({
                  prompt: task.prompt,
                  category: task.category ?? 'Travel',
                  deadline: task.deadline,
                  travelDetails: task.travelDetails,
                });
                navigate('home');
                showToast('Loaded your trip preferences to edit');
              }}
              onCancelTask={handleCancelTask}
              onRetryTask={handleRetryTask}
              onBackToTasks={() => navigate('tasks')}
              onNavigate={navigate}
            />
          )}

          {currentPage === 'trust' && (
            <TrustCenterView
              agents={agents}
              permissionRequests={permissionRequests}
              onApproveRequest={handleApprovePermissionRequest}
              onRejectRequest={handleRejectPermissionRequest}
              onRevokePermission={handleRevokePermissionRequest}
              onPreviewDemoRequest={() =>
                handleFindAgentsForTask(
                  'Plan a 4-day trip to Lisbon with hotels and train options',
                  { prompt: 'Plan a 4-day trip to Lisbon with hotels and train options', demo: true }
                )
              }
              onNavigate={navigate}
            />
          )}

          {currentPage === 'activity' && (
            <ActivityView activities={activities} onNavigate={navigate} />
          )}

          {currentPage === 'edit-profile' && (
            <EditProfilePage
              user={user}
              onSaveProfile={(updated) => {
                setUser(updated);
                showToast('Profile saved in this browser');
              }}
              onNavigate={navigate}
            />
          )}

          {currentPage === 'settings' && (
            <SettingsView
              user={user}
              agents={agents}
              activityCount={activities.length}
              onSaveUser={(updated, toastMessage) => {
                setUser(updated);
                showToast(toastMessage ?? 'Preferences saved');
              }}
              onRevokeAgent={handleDisconnectAgent}
              onClearActivityHistory={handleClearActivityHistory}
              onResetWorkspace={handleResetWorkspace}
              onNavigate={navigate}
            />
          )}
        </main>
      </div>

      <AgentDetailDrawer
        agent={selectedAgent}
        onClose={() => setSelectedAgentId(null)}
        onToggleConnect={handleToggleConnect}
        onTogglePermission={handleTogglePermission}
        onTrySamplePrompt={(prompt) =>
          handleFindAgentsForTask(prompt, { prompt, demo: true })
        }
      />

      <ConfirmDialog
        open={logoutDialogOpen}
        title="Are you sure you want to log out?"
        description="You will be returned to the login screen and any active session state will be cleared."
        confirmLabel={logoutBusy ? 'Logging out...' : 'Logout'}
        cancelLabel="Cancel"
        variant="default"
        busy={logoutBusy}
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutDialogOpen(false)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#244D3A] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-lg shadow-[#172B22]/20"
        >
          <Check className="h-4 w-4 text-[#D6E4D4]" strokeWidth={2.25} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
