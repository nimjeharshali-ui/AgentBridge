import type { CurrencyCode } from '../utils/currencies';

export type NavPage =
  | 'home'
  | 'discover'
  | 'connections'
  | 'tasks'
  | 'results'
  | 'trust'
  | 'activity'
  | 'edit-profile'
  | 'settings';

export type AuthRoute =
  | 'signup'
  | 'login'
  | 'forgot-password'
  | 'verify-email'
  | 'reset-password';

export type AppRoute = 'landing' | NavPage | AuthRoute;

export type AgentCategory =
  | 'Travel'
  | 'Research'
  | 'Writing'
  | 'Planning'
  | 'Finance'
  | 'Support';

export type AgentIconKey =
  | 'plane'
  | 'bed'
  | 'train'
  | 'compass'
  | 'feather'
  | 'calendar'
  | 'wallet'
  | 'mail'
  | 'file';

export interface AgentPermission {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
}

export type AgentConnectionState = 'never' | 'pending' | 'connected' | 'disconnected';

export interface AgenticWebMetadata {
  networkName: string;
  networkUrl: string;
  manifestUrl: string;
  hoconUrl: string;
  frontMan: string;
  peerPolicyMode: string;
  allowedPeers: string[];
  actionToolNames: string[];
  sampleQueries: string[];
  defaultRouterUrl?: string;
  defaultModel?: string;
  fetchedAt: string;
}

export interface Agent {
  id: string;
  name: string;
  provider: string;
  origin: string;
  listingType: 'demo' | 'published';
  category: AgentCategory;
  icon: AgentIconKey;
  shortTagline: string;
  whatItDoes: string;
  capabilities: string[];
  infoNeeded: string;
  resultProvided: string;
  fullDescription: string;
  samplePrompt: string;
  featuredOnHome: boolean;
  pricingLabel: string;
  connected: boolean;
  connectionStatus?: AgentConnectionState;
  paused: boolean;
  lastUsed: string | null;
  connectedAt?: string | null;
  lastCommunication?: string | null;
  permissions: AgentPermission[];
  /** Present only for real agents discovered from an Open Agentic Web manifest. */
  agenticWeb?: AgenticWebMetadata;
}

export type ActivityType =
  | 'Task created'
  | 'Agent discovered'
  | 'Connection requested'
  | 'Permission approved'
  | 'Permission rejected'
  | 'Request sent'
  | 'Response received'
  | 'Task completed'
  | 'Communication failed'
  | 'Task'
  | 'Connection'
  | 'Permission';

export type ActivityStatus =
  | 'Recorded'
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Revoked'
  | 'Sent'
  | 'Received'
  | 'Completed'
  | 'Failed'
  | 'Connected'
  | 'Paused'
  | 'Updated'
  | 'Removed'
  | 'Cancelled';

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  agents: string[];
  timestamp: string;
  dateGroup: string;
  isoDate?: string;
  status: ActivityStatus;
  details: string;
  errorHelp?: string;
  isDemo: boolean;
}

export type StepStatus = 'waiting' | 'working' | 'done';

export interface TaskAgentStep {
  id: string;
  agentId: string;
  agentName: string;
  source?: 'demo' | 'published-agent' | 'agentbridge-runtime';
  role: string;
  matchReason?: string;
  infoNeeded: string;
  resultProvided: string;
  approved: boolean;
  status: StepStatus;
  outputText: string;
}

export type TaskStatus =
  | 'awaiting_approval'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type TaskCategoryOption = 'Auto' | AgentCategory;

export type SmartTaskCategory =
  | 'Travel'
  | 'Research'
  | 'General Research'
  | 'Business Research'
  | 'Shopping'
  | 'Career'
  | 'Education'
  | 'Relocation'
  | 'Writing'
  | 'Project Planning'
  | 'Development'
  | 'Software Development'
  | 'Finance'
  | 'Productivity'
  | 'Other';

export interface ResearchTaskDetails {
  topic: string;
  depth: string;
  preferredSources: string;
}

export interface WritingTaskDetails {
  contentType: string;
  topic: string;
  tone: string;
  length: string;
}

export interface DevelopmentTaskDetails {
  projectDescription: string;
  techPreferences: string;
  requirements: string;
}

export interface FinanceTaskDetails {
  goal: string;
  budget: string;
  currency: CurrencyCode;
}

export interface ProjectPlanningTaskDetails {
  goal: string;
  milestones: string;
  teamSize: string;
}

export interface ProductivityTaskDetails {
  focusArea: string;
  outputFormat: string;
}

export interface OtherTaskDetails {
  extraContext: string;
}

export interface SmartTaskDetails {
  category: SmartTaskCategory;
  research?: ResearchTaskDetails;
  writing?: WritingTaskDetails;
  development?: DevelopmentTaskDetails;
  finance?: FinanceTaskDetails;
  projectPlanning?: ProjectPlanningTaskDetails;
  productivity?: ProductivityTaskDetails;
  other?: OtherTaskDetails;
}

export type BudgetTier = 'economy' | 'standard' | 'premium' | 'custom';

export interface TravelTaskDetails {
  startingCity: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  travellers: number;
  budgetTier: BudgetTier;
  isEstimatedBudget: boolean;
  totalBudget: string;
  budgetPerPerson: string;
  currency: CurrencyCode;
  preferredTransport: string;
  accommodationPreference: string;
  interests: string[];
}

export interface TaskCreationPayload {
  prompt: string;
  demo?: boolean;
  category?: AgentCategory;
  smartCategory?: SmartTaskCategory;
  smartDetails?: SmartTaskDetails;
  deadline?: string;
  travelDetails?: TravelTaskDetails;
}

export interface UserTask {
  id: string;
  title: string;
  prompt: string;
  createdAt: string;
  status: TaskStatus;
  category?: AgentCategory;
  smartCategory?: SmartTaskCategory;
  smartDetails?: SmartTaskDetails;
  deadline?: string;
  travelDetails?: TravelTaskDetails;
  matchedAgentIds?: string[];
  dataSharingConsent?: boolean;
  consentRecordedAt?: string;
  steps: TaskAgentStep[];
  combinedResultTitle: string;
  combinedResultSections: { heading: string; body: string }[];
  modelUsed?: string;
  executedAt?: string;
  executionDurationMs?: number;
  liveSourcesQueried?: boolean;
  externalAgentsContacted?: boolean;
  failureReason?: string;
  isDemo: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timeAgo: string;
  read: boolean;
  targetPage: NavPage;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentColor = 'forest' | 'pine' | 'moss' | 'eucalyptus';

export interface NotificationPreferences {
  emailNotifications: boolean;
  connectionRequests: boolean;
  taskCompletion: boolean;
  agentActivity: boolean;
  agentErrors: boolean;
}

export interface AppearancePreferences {
  themeMode: ThemeMode;
  accentColor: AccentColor;
}

export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';

export interface RegionalPreferences {
  language: string;
  region: string;
  dateFormat: DateFormatOption;
  timezone: string;
  currency: CurrencyCode;
}

export interface UserProfile {
  name: string;
  email: string;
  username: string;
  bio: string;
  workspaceName: string;
  avatarUrl: string;
  alwaysAskBeforeConnecting: boolean;
  alwaysAskBeforeSending: boolean;
  saveActivityHistory: boolean;
  appearance: AppearancePreferences;
  notifications: NotificationPreferences;
  preferences: RegionalPreferences;
}

export interface AiProviderOption {
  id: 'gemini' | 'openai' | 'anthropic';
  name: string;
  available: boolean;
  note: string;
}

export interface AiModelOption {
  id: 'gemini-helium' | 'gemini-3.5-flash-lite';
  label: string;
  description: string;
}

export interface ServerAiConfigStatus {
  provider: 'gemini' | 'openai' | 'anthropic';
  model: 'gemini-helium' | 'gemini-3.5-flash-lite';
  geminiConfigured: boolean;
  keySource: 'environment' | 'not_configured';
  persistenceScope: 'server_session';
  updatedAt: string | null;
  lastTestedAt: string | null;
  lastTestOk: boolean | null;
  lastTestLatencyMs: number | null;
  lastTestMessage: string | null;
  supportedProviders: AiProviderOption[];
  supportedModels: AiModelOption[];
}

export type PermissionRequestStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface AgentPermissionRequest {
  id: string;
  taskId: string;
  taskTitle: string;
  requestingAgentId: string;
  requestingAgentName: string;
  destinationAgentId: string;
  destinationAgentName: string;
  destinationOrigin: string;
  purpose: string;
  usageSummary?: string;
  requestedCapabilities: string[];
  informationShared: string;
  status: PermissionRequestStatus;
  createdAt: string;
  decidedAt?: string;
  isDemo: boolean;
}
