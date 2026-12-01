create table if not exists public.vera_user_tutorial_progress (
  user_id bigint primary key
    references public.vera_users(id) on delete cascade,

  viewed_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.vera_user_tutorial_progress
  enable row level security;

revoke all on public.vera_user_tutorial_progress
  from public, anon, authenticated;

grant select, insert, update, delete
  on public.vera_user_tutorial_progress
  to service_role;