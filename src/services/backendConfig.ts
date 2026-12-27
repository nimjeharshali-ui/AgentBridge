import { supabase } from '../utils/supabase';

// Typed integration boundary for Supabase Auth, Postgres + RLS,
// real agent discovery, independent A2A messaging, and Agentic Web runtime.
// These flags describe configured/local capabilities, not a verified live agent connection.

export interface BackendReadinessStatus {
  supabaseAuthConfigured: boolean;
  databaseRlsConnected: boolean;
  officialRuntimeBundled: boolean;
  liveAgentDiscoveryConnected: boolean;
  agentToAgentRuntimeConnected: boolean;
  agenticWebProtocolConnected: boolean;
}

export const BACKEND_READINESS: BackendReadinessStatus = {
  supabaseAuthConfigured: supabase !== null,
  databaseRlsConnected: false,
  officialRuntimeBundled: true,
  liveAgentDiscoveryConnected: true,
  agentToAgentRuntimeConnected: false,
  agenticWebProtocolConnected: true,
};

// Table contract installed by the workspace migration; live application is not verified here.
export const PLANNED_SUPABASE_TABLES = [
  'profiles',
  'agents',
  'agent_connections',
  'tasks',
  'task_steps',
  'permission_requests',
  'activity_events',
] as const;

export type PlannedSupabaseTable = (typeof PLANNED_SUPABASE_TABLES)[number];

