-- ONLY ephemeral CI PostgreSQL. Not for Supabase or production.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users(id uuid primary key,is_anonymous boolean not null default false);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
-- Model the more permissive historical defaults in Supabase.
alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
insert into auth.users values
 ('00000000-0000-4000-8000-000000000001',false),
 ('00000000-0000-4000-8000-000000000002',false),
 ('00000000-0000-4000-8000-000000000003',true);

create publication supabase_realtime;
