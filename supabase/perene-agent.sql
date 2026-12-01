-- Perene, the stylist agent: chat history + per-customer style memory.
-- Run once in Supabase → SQL Editor. Safe to re-run.
begin;

-- What Perene remembers about each customer ("Hates heels", "Office 3 days a week").
create table if not exists public.stylist_memory (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete cascade not null,
  fact        text not null check (char_length(fact) between 1 and 280),
  source      text not null default 'chat' check (source in ('chat', 'user')),
  created_at  timestamptz default now()
);
create index if not exists stylist_memory_user_id_idx on public.stylist_memory(user_id);

alter table public.stylist_memory enable row level security;
drop policy if exists "users: read own stylist memory"   on public.stylist_memory;
drop policy if exists "users: add own stylist memory"    on public.stylist_memory;
drop policy if exists "users: delete own stylist memory" on public.stylist_memory;
create policy "users: read own stylist memory"   on public.stylist_memory for select using (auth.uid() = user_id);
create policy "users: add own stylist memory"    on public.stylist_memory for insert with check (auth.uid() = user_id);
create policy "users: delete own stylist memory" on public.stylist_memory for delete using (auth.uid() = user_id);

-- The conversation with Perene. Assistant turns can carry outfit cards.
create table if not exists public.stylist_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete cascade not null,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null,
  outfit_ids  uuid[] default '{}',
  chips       text[] default '{}',
  created_at  timestamptz default now()
);
create index if not exists stylist_messages_user_created_idx
  on public.stylist_messages(user_id, created_at desc);

alter table public.stylist_messages enable row level security;
drop policy if exists "users: read own stylist messages"   on public.stylist_messages;
drop policy if exists "users: delete own stylist messages" on public.stylist_messages;
create policy "users: read own stylist messages"   on public.stylist_messages for select using (auth.uid() = user_id);
create policy "users: delete own stylist messages" on public.stylist_messages for delete using (auth.uid() = user_id);
-- Messages are written only by the server (service role), never by the app.

commit;

-- Short visual description per closet item ("red wide-leg trousers"), written
-- by the server the first time Perene sees the item.
alter table public.wardrobe_items add column if not exists description text;

-- Photos shared in the chat ("saw this at the mall — what goes with it?").
alter table public.stylist_messages add column if not exists image_path text;
alter table public.stylist_messages add column if not exists image_note text;

-- Safety turns (crisis / eating / blocked_photo) so the app shows support cards.
alter table public.stylist_messages add column if not exists safety text;
