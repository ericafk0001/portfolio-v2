





create table if not exists public.blog_post_stats (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  likes bigint not null default 0
);



drop function if exists public.increment_blog_view(text);
drop function if exists public.set_blog_like(text, boolean);

alter table public.blog_post_stats drop column if exists views;

create table if not exists public.blog_post_views (
  post_slug text not null check (post_slug ~ '^[a-z0-9-]+$'),
  visitor_id text not null check (visitor_id ~ '^[A-Za-z0-9-]{16,64}$'),
  created_at timestamptz not null default now(),
  primary key (post_slug, visitor_id)
);

alter table public.blog_post_stats enable row level security;
alter table public.blog_post_views enable row level security;



drop policy if exists "blog post stats are public" on public.blog_post_stats;
create policy "blog post stats are public"
  on public.blog_post_stats
  for select
  to anon, authenticated
  using (true);

grant select on public.blog_post_stats to anon, authenticated;
revoke all on public.blog_post_views from public, anon, authenticated;

create or replace function public.record_blog_view(post_slug text, visitor_id text)
returns table (views bigint, likes bigint)
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.blog_post_views (post_slug, visitor_id)
  values (record_blog_view.post_slug, record_blog_view.visitor_id)
  on conflict do nothing;

  insert into public.blog_post_stats (slug)
  values (record_blog_view.post_slug)
  on conflict (slug) do nothing;

  return query
    select
      (select count(*) from public.blog_post_views as v
        where v.post_slug = record_blog_view.post_slug),
      s.likes
    from public.blog_post_stats as s
    where s.slug = record_blog_view.post_slug;
end;
$$;

create or replace function public.set_blog_like(post_slug text, liked boolean)
returns table (views bigint, likes bigint)
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.blog_post_stats as stats (slug, likes)
  values (set_blog_like.post_slug, case when liked then 1 else 0 end)
  on conflict (slug) do update
    set likes = greatest(stats.likes + case when liked then 1 else -1 end, 0);

  return query
    select
      (select count(*) from public.blog_post_views as v
        where v.post_slug = set_blog_like.post_slug),
      s.likes
    from public.blog_post_stats as s
    where s.slug = set_blog_like.post_slug;
end;
$$;

revoke all on function public.record_blog_view(text, text) from public;
revoke all on function public.set_blog_like(text, boolean) from public;
grant execute on function public.record_blog_view(text, text) to anon, authenticated;
grant execute on function public.set_blog_like(text, boolean) to anon, authenticated;
