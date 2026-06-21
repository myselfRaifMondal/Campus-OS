-- Campus OS database, data isolation, billing and lifecycle migration.
create extension if not exists "pgcrypto";

create type public.exam_status as enum ('active','completed','archived');
create type public.topic_difficulty as enum ('easy','medium','hard');
create type public.topic_importance as enum ('low','medium','high');
create type public.topic_status as enum ('todo','in_progress','completed','skipped');
create type public.task_type as enum ('learn','practice','revision','mock','review');
create type public.task_status as enum ('todo','in_progress','completed','missed','cancelled');
create type public.job_status as enum ('queued','processing','completed','failed');
create type public.subscription_status as enum ('trialing','active','paused','cancelled','completed','halted','expired','created');
create type public.notification_channel as enum ('email','push','whatsapp','sms');
create type public.notification_status as enum ('queued','sent','failed','cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  timezone text not null default 'Asia/Kolkata',
  education_level text,
  preferred_study_time text,
  daily_study_goal_minutes integer default 120 check(daily_study_goal_minutes between 0 and 960),
  phone_number text,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check(char_length(title) between 3 and 160),
  exam_date date not null,
  target_score text,
  exam_type text,
  status public.exam_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index exams_user_date_idx on public.exams(user_id,exam_date);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  name text not null,
  color text,
  priority public.topic_importance not null default 'medium',
  created_at timestamptz not null default now()
);
create table public.syllabus_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  storage_path text,
  original_name text not null,
  mime_type text not null,
  file_size bigint not null,
  processing_status public.job_status not null default 'queued',
  extraction jsonb,
  processed_at timestamptz,
  delete_after timestamptz not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index syllabus_files_retention_idx on public.syllabus_files(delete_after) where deleted_at is null;
create table public.modules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  sequence integer not null default 1,
  created_at timestamptz not null default now()
);
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  module_id uuid not null references public.modules(id) on delete cascade,
  source_file_id uuid references public.syllabus_files(id) on delete set null,
  title text not null,
  chapter_title text,
  subtopics jsonb not null default '[]'::jsonb,
  difficulty public.topic_difficulty not null default 'medium',
  importance public.topic_importance not null default 'medium',
  estimated_minutes integer not null check(estimated_minutes between 15 and 720),
  weightage_hint numeric,
  prerequisites jsonb not null default '[]'::jsonb,
  recommended_method text not null default 'learn',
  confidence_score numeric check(confidence_score between 0 and 1),
  status public.topic_status not null default 'todo',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index topics_exam_idx on public.topics(exam_id,user_id);

create table public.availability_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  day_of_week integer not null check(day_of_week between 0 and 6),
  available_minutes integer not null check(available_minutes between 0 and 960),
  created_at timestamptz not null default now(),
  unique(user_id,exam_id,day_of_week)
);
create table public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  date date not null,
  reason text,
  unique(user_id,exam_id,date)
);
create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  status text not null default 'active',
  generation_input jsonb not null default '{}'::jsonb,
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  plan_id uuid references public.study_plans(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  scheduled_date date not null,
  start_time time,
  duration_minutes integer not null check(duration_minutes between 5 and 240),
  task_type public.task_type not null,
  title text not null,
  priority integer not null default 0,
  status public.task_status not null default 'todo',
  revision_stage integer,
  completed_at timestamptz,
  missed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_tasks_queue_idx on public.study_tasks(user_id,scheduled_date,status);
create table public.revision_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  study_task_id uuid references public.study_tasks(id) on delete set null,
  scheduled_for date not null,
  revision_stage integer not null,
  status public.task_status not null default 'todo',
  created_at timestamptz not null default now()
);

create table public.quiz_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete cascade,
  title text not null,
  content jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create table public.flashcard_decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now()
);
create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  deck_id uuid not null references public.flashcard_decks(id) on delete cascade,
  front text not null,
  back text not null,
  next_review_at timestamptz,
  interval_days integer not null default 0,
  ease_factor numeric not null default 2.5,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'campus_os',
  provider_subscription_id text,
  plan_key text not null default 'free',
  status public.subscription_status not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider,provider_subscription_id)
);
create index subscriptions_user_idx on public.subscriptions(user_id,status);
create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  feature_key text not null,
  limit_value integer not null,
  usage_value integer not null default 0,
  resets_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,feature_key)
);
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null unique,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete cascade,
  job_type text not null,
  status public.job_status not null default 'queued',
  input_tokens_estimate integer,
  output_tokens_estimate integer,
  failure_reason text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create table public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  feature_key text not null,
  credits_used integer not null,
  model text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email_enabled boolean not null default true,
  push_enabled boolean not null default false,
  whatsapp_enabled boolean not null default false,
  sms_enabled boolean not null default false,
  quiet_hours_start time,
  quiet_hours_end time,
  updated_at timestamptz not null default now()
);
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.notification_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel public.notification_channel not null,
  title text not null,
  body text not null,
  metadata jsonb,
  send_at timestamptz not null,
  sent_at timestamptz,
  status public.notification_status not null default 'queued',
  failure_reason text,
  created_at timestamptz not null default now()
);
create index notification_queue_due_idx on public.notification_queue(status,send_at);
create table public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  queue_id uuid references public.notification_queue(id) on delete set null,
  channel public.notification_channel not null,
  title text,
  status public.notification_status not null,
  created_at timestamptz not null default now()
);
create table public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null,
  access_token_encrypted text not null,
  refresh_token_encrypted text,
  expires_at timestamptz not null,
  scopes text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,provider)
);
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  study_task_id uuid not null references public.study_tasks(id) on delete cascade,
  provider text not null default 'google',
  provider_event_id text not null,
  created_at timestamptz not null default now(),
  unique(provider,provider_event_id)
);
create table public.internal_admins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null default 'owner',
  created_at timestamptz not null default now()
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Start every new user on a seven-day Pro trial. Cron converts them to free afterwards.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
declare reset_at timestamptz:=date_trunc('month',now())+interval '1 month';
begin
  insert into public.profiles(id,email,full_name) values(new.id,coalesce(new.email,''),coalesce(new.raw_user_meta_data->>'full_name',''));
  insert into public.subscriptions(user_id,provider,plan_key,status,trial_ends_at) values(new.id,'campus_os','pro','trialing',now()+interval '7 days');
  insert into public.entitlements(user_id,feature_key,limit_value,resets_at) values
    (new.id,'active_exams',5,reset_at),(new.id,'syllabus_imports',3,reset_at),(new.id,'ai_credits',120,reset_at),
    (new.id,'whatsapp_reminders',20,reset_at),(new.id,'sms_reminders',5,reset_at);
  insert into public.notification_preferences(user_id) values(new.id);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Atomic quota reservation. User id ownership check prevents an authenticated client charging somebody else.
create or replace function public.consume_entitlement(p_user_id uuid,p_feature_key text,p_quantity integer default 1)
returns boolean language plpgsql security definer set search_path=public as $$
declare row_value public.entitlements%rowtype;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then return false; end if;
  select * into row_value from public.entitlements where user_id=p_user_id and feature_key=p_feature_key for update;
  if not found then return false; end if;
  if row_value.resets_at<=now() then
    update public.entitlements set usage_value=0,resets_at=date_trunc('month',now())+interval '1 month',updated_at=now() where id=row_value.id;
    select * into row_value from public.entitlements where id=row_value.id;
  end if;
  if row_value.usage_value+p_quantity>row_value.limit_value then return false; end if;
  update public.entitlements set usage_value=usage_value+p_quantity,updated_at=now() where id=row_value.id;
  insert into public.ai_usage_events(user_id,feature_key,credits_used) values(p_user_id,p_feature_key,p_quantity);
  return true;
end;
$$;
grant execute on function public.consume_entitlement(uuid,text,integer) to authenticated;

-- User data isolation.
alter table public.profiles enable row level security;
alter table public.exams enable row level security;
alter table public.subjects enable row level security;
alter table public.syllabus_files enable row level security;
alter table public.modules enable row level security;
alter table public.topics enable row level security;
alter table public.availability_rules enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.study_plans enable row level security;
alter table public.study_tasks enable row level security;
alter table public.revision_events enable row level security;
alter table public.quiz_sets enable row level security;
alter table public.flashcard_decks enable row level security;
alter table public.flashcards enable row level security;
alter table public.subscriptions enable row level security;
alter table public.entitlements enable row level security;
alter table public.payment_events enable row level security;
alter table public.ai_jobs enable row level security;
alter table public.ai_usage_events enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_queue enable row level security;
alter table public.notification_logs enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.calendar_events enable row level security;
alter table public.internal_admins enable row level security;
alter table public.audit_logs enable row level security;

create policy "profile_select_own" on public.profiles for select using(id=auth.uid());
create policy "profile_update_own" on public.profiles for update using(id=auth.uid()) with check(id=auth.uid());
create policy "exams_own" on public.exams for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "subjects_own" on public.subjects for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "syllabus_files_own" on public.syllabus_files for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "modules_own" on public.modules for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "topics_own" on public.topics for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "availability_own" on public.availability_rules for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "blocked_dates_own" on public.blocked_dates for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "plans_own" on public.study_plans for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "tasks_own" on public.study_tasks for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "revisions_own" on public.revision_events for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "quiz_sets_own" on public.quiz_sets for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "decks_own" on public.flashcard_decks for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "flashcards_own" on public.flashcards for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "subscriptions_read_own" on public.subscriptions for select using(user_id=auth.uid());
create policy "entitlements_read_own" on public.entitlements for select using(user_id=auth.uid());
create policy "jobs_read_own" on public.ai_jobs for select using(user_id=auth.uid());
create policy "ai_usage_read_own" on public.ai_usage_events for select using(user_id=auth.uid());
create policy "preferences_own" on public.notification_preferences for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "push_own" on public.push_subscriptions for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "queue_read_own" on public.notification_queue for select using(user_id=auth.uid());
create policy "logs_read_own" on public.notification_logs for select using(user_id=auth.uid());
create policy "connected_read_own" on public.connected_accounts for select using(user_id=auth.uid());
create policy "calendar_own" on public.calendar_events for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "audit_read_own" on public.audit_logs for select using(user_id=auth.uid());
create policy "payment_events_no_client_read" on public.payment_events for select using(false);
create policy "internal_admin_self_read" on public.internal_admins for select using(user_id=auth.uid());

-- Buckets are private; app uses signed access and direct per-user paths only.
insert into storage.buckets(id,name,public) values
  ('syllabus-uploads','syllabus-uploads',false),('user-exports','user-exports',false),('profile-assets','profile-assets',false)
on conflict(id) do nothing;
create policy "syllabus_storage_own" on storage.objects for all using(bucket_id='syllabus-uploads' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='syllabus-uploads' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "exports_storage_own" on storage.objects for all using(bucket_id='user-exports' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='user-exports' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "profiles_storage_own" on storage.objects for all using(bucket_id='profile-assets' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='profile-assets' and (storage.foldername(name))[1]=auth.uid()::text);
