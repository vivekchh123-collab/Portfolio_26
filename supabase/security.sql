-- =====================================================================
-- Portfolio_26 - database lockdown for the `profiles` table
-- Run ONCE in Supabase Dashboard > SQL Editor, AFTER deploying the new code
-- AND adding SUPABASE_SERVICE_ROLE_KEY to your hosting environment.
--
-- What it does:
--   1. adds a column for the HASHED resume password
--   2. turns Row Level Security ON
--   3. removes every old (possibly "allow all") policy
--   4. lets the public READ only the safe, public columns
--   5. removes ALL public write access (writes now go through the
--      server API, which checks your Clerk login)
--
-- Columns NOT readable by the public anymore: email, resume_data,
-- resume_password_hash.
-- =====================================================================
begin;

alter table public.profiles add column if not exists resume_password_hash text;

alter table public.profiles enable row level security;

do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'profiles' loop
    execute format('drop policy %I on public.profiles', p.policyname);
  end loop;
end $$;

create policy "public can read profile rows"
  on public.profiles for select
  to anon, authenticated
  using (true);

revoke all on public.profiles from anon, authenticated;

grant select (
  user_id, username, name, role, bio, signature, profile_img,
  follower_count, following_count, like_count, total_cgpa, semester_grades,
  custom_links, certificates, projects,
  project_likes_map, project_comments_map, cert_likes_map, cert_comments_map,
  updated_at
) on public.profiles to anon, authenticated;

commit;

-- ---------------------------------------------------------------------
-- VERIFY (run these after; each should behave as described)
-- ---------------------------------------------------------------------
-- select tablename, rowsecurity from pg_tables where tablename = 'profiles';   -- rowsecurity = true
-- select policyname, cmd, roles from pg_policies where tablename = 'profiles'; -- only the SELECT policy
-- Using your anon key from a browser console, these must now FAIL:
--   supabase.from('profiles').select('email')            -> permission denied
--   supabase.from('profiles').select('resume_data')      -> permission denied
--   supabase.from('profiles').update({like_count: 999})  -> permission denied