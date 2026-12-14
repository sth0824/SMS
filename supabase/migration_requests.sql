-- 요청 게시판: 새 테이블만 추가 (기존 테이블은 변경하지 않음)
begin;

create table requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null default '개선' check (kind in ('오류', '개선', '기타')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 5000),
  author text check (char_length(author) <= 40),
  status text not null default '접수' check (status in ('접수', '진행 중', '완료', '보류')),
  created_at timestamptz not null default now()
);

create table request_replies (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references requests(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table requests enable row level security;
alter table request_replies enable row level security;

create policy requests_read on requests for select using (true);
create policy requests_add on requests for insert with check (true);
create policy requests_status on requests for update using (true) with check (true);
create policy replies_read on request_replies for select using (true);
create policy replies_add on request_replies for insert with check (true);

revoke all on requests, request_replies from anon, authenticated;
grant select, insert on requests, request_replies to anon, authenticated;
grant update (status) on requests to anon, authenticated;

alter publication supabase_realtime add table requests, request_replies;

commit;
