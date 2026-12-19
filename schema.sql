create table public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  mode text not null check (mode in ('text','image')),
  prompt text not null,
  image_url text,
  aspect_ratio text default '16:9',
  status text not null default 'processing',
  prediction_id text,
  video_url text,
  error text,
  created_at timestamptz not null default now()
);
create index on public.generations (user_id, created_at desc);

alter table public.generations enable row level security;
create policy "read own generations" on public.generations
  for select using (auth.uid() = user_id);
-- inserts/updates happen server-side with the service role only

insert into storage.buckets (id, name, public) values
  ('uploads', 'uploads', true), ('videos', 'videos', true)
on conflict do nothing;

create policy "upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
