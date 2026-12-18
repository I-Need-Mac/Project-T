create schema studio_private;
revoke all on schema studio_private from public,anon,authenticated;
create table studio_private.reviewers (uid uuid primary key references auth.users(id) on delete cascade);
create table studio_private.submissions(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null, project uuid not null,
 version int not null, title text not null, author text not null, price int not null check(price>=0),
 story jsonb not null, state text not null default 'pending' check(state in ('pending','reviewing','changes','rejected','approved','published','withdrawn','closed','suspended')),
 note text not null default '', reviewer uuid, submitted timestamptz default now(), decided timestamptz,
 unique(owner_id,project,version));
create unique index one_pending on studio_private.submissions(owner_id,project) where state in ('pending','reviewing','approved');
create unique index one_live on studio_private.submissions(owner_id,project) where state='published';
alter table studio_private.submissions enable row level security;
alter table studio_private.reviewers enable row level security;
create table studio_private.invites(email text primary key);
alter table studio_private.invites enable row level security;
revoke all on studio_private.invites from public,anon,authenticated;
create function studio_private.dispatch(op text, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid();
 staff boolean := exists(select from studio_private.reviewers where uid=u) or exists(select from auth.users a join studio_private.invites i on i.email=lower(a.email) where a.id=u and a.email_confirmed_at is not null and a.deleted_at is null);
 r studio_private.submissions;
 p uuid;
 s jsonb;
 decision text;
begin
 if op='market' then
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'author',author,'version',version,'intro',story->>'intro','genre',story->>'genre') order by decided desc) from studio_private.submissions where state='published' and price=0),'[]');
 end if;
 if op='read' then
 return (select story from studio_private.submissions where id=(payload->>'id')::uuid and state='published' and price=0);
 end if;
 if u is null then raise exception '로그인이 필요합니다'; end if;
 if op='account' then return jsonb_build_object('staff',staff); end if;
 if op='mine' or (op='queue' and staff) then
 return coalesce((select jsonb_agg(to_jsonb(t) order by submitted desc) from
 (select id,project,version,title,author,price,state,note,submitted from studio_private.submissions where owner_id=u or op='queue' order by submitted desc limit 200) t),'[]');
 end if;
 if op='submit' then
 p := (payload->>'project')::uuid;
 s := payload->'story';
 if payload->>'rights' is distinct from 'true' or coalesce(jsonb_typeof(s->'nodes'),'')<>'array'
 or coalesce(length(trim(s->>'title')),0) not between 1 and 100 or coalesce(length(trim(s->>'author')),0) not between 1 and 60
 or jsonb_array_length(s->'nodes') not between 2 and 3000 or octet_length(s::text)>4000000
 then raise exception '작품 정보 또는 용량을 확인하세요 (최대 4MB)'; end if;
 perform pg_advisory_xact_lock(hashtext(u::text||p::text));
 if (select count(*) from studio_private.submissions where owner_id=u and submitted>now()-interval '1 day')>=10 then raise exception '하루 10건까지 제출할 수 있습니다'; end if;
 insert into studio_private.submissions(owner_id,project,version,title,author,price,story)
 select u,p,coalesce(max(version),0)+1,s->>'title',s->>'author',(s->>'price')::int,s from studio_private.submissions where owner_id=u and project=p returning * into r;
 return to_jsonb(r.id);
 end if;
 select * into r from studio_private.submissions where id=(payload->>'id')::uuid for update;
 if not found or (r.owner_id<>u and not staff) then raise exception '접근 권한이 없습니다'; end if;
 if op='detail' then return to_jsonb(r); end if;
 if op='withdraw' and r.owner_id=u and r.state='pending' then decision:='withdrawn';
 elsif op='close' and r.owner_id=u and r.state='published' then decision:='closed';
 elsif op='publish' and r.owner_id=u and r.state='approved' and r.price=0 then
 update studio_private.submissions set state='closed' where owner_id=u and project=r.project and state='published';
 decision:='published';
 elsif staff and op='review' and r.owner_id<>u and (
 (r.state='pending' and payload->>'state'='reviewing') or
 (r.state='reviewing' and payload->>'state' in ('changes','rejected','approved')) or
 (r.state='published' and payload->>'state'='suspended')) then
 decision:=payload->>'state';
 if decision in ('changes','rejected','suspended') and coalesce(trim(payload->>'note'),'')='' then raise exception '사유를 입력하세요'; end if;
 update studio_private.submissions set reviewer=u,note=left(coalesce(payload->>'note',''),2000),decided=now() where id=r.id;
 else raise exception '권한 또는 현재 상태를 확인하세요. 자가 검수와 유료 공개는 제한됩니다'; end if;
 update studio_private.submissions set state=decision where id=r.id;
 return to_jsonb(decision);
end $$;

revoke all on function studio_private.dispatch(text,jsonb) from public;
grant usage on schema studio_private to anon,authenticated;
revoke all on all tables in schema studio_private from public,anon,authenticated;
grant execute on function studio_private.dispatch(text,jsonb) to anon,authenticated;
create function public.studio_action(op text,payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$select studio_private.dispatch(op,payload)$$;
revoke all on function public.studio_action(text,jsonb) from public;
grant execute on function public.studio_action(text,jsonb) to anon,authenticated;
