create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  profile_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agents (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  agent_data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.agent_connections (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  agent_id text not null,
  connection_data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  unique (user_id, agent_id)
);

create table if not exists public.tasks (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  task_data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.task_steps (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  task_id text not null,
  step_data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, task_id)
    references public.tasks (user_id, id)
    on delete cascade
);

create table if not exists public.permission_requests (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  task_id text,
  request_data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.activity_events (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  event_data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists tasks_user_updated_idx
  on public.tasks (user_id, updated_at desc);
create index if not exists task_steps_user_task_idx
  on public.task_steps (user_id, task_id);
create index if not exists permission_requests_user_task_idx
  on public.permission_requests (user_id, task_id);
create index if not exists activity_events_user_created_idx
  on public.activity_events (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.agents enable row level security;
alter table public.agent_connections enable row level security;
alter table public.tasks enable row level security;
alter table public.task_steps enable row level security;
alter table public.permission_requests enable row level security;
alter table public.activity_events enable row level security;

create policy profiles_owner_all
  on public.profiles for all to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy agents_owner_all
  on public.agents for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy agent_connections_owner_all
  on public.agent_connections for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy tasks_owner_all
  on public.tasks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy task_steps_owner_all
  on public.task_steps for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy permission_requests_owner_all
  on public.permission_requests for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy activity_events_owner_all
  on public.activity_events for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.profiles,
  public.agents,
  public.agent_connections,
  public.tasks,
  public.task_steps,
  public.permission_requests,
  public.activity_events
from anon;

grant select, insert, update, delete on public.profiles,
  public.agents,
  public.agent_connections,
  public.tasks,
  public.task_steps,
  public.permission_requests,
  public.activity_events
to authenticated;

create or replace function public.agentbridge_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.agentbridge_set_updated_at();
create trigger agents_set_updated_at
  before update on public.agents
  for each row execute function public.agentbridge_set_updated_at();
create trigger agent_connections_set_updated_at
  before update on public.agent_connections
  for each row execute function public.agentbridge_set_updated_at();
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.agentbridge_set_updated_at();
create trigger task_steps_set_updated_at
  before update on public.task_steps
  for each row execute function public.agentbridge_set_updated_at();
create trigger permission_requests_set_updated_at
  before update on public.permission_requests
  for each row execute function public.agentbridge_set_updated_at();

create or replace function public.agentbridge_create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, profile_data)
  values (
    new.id,
    jsonb_build_object(
      'full_name',
      coalesce(new.raw_user_meta_data ->> 'full_name', '')
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger agentbridge_auth_user_profile
  after insert on auth.users
  for each row execute function public.agentbridge_create_profile();
