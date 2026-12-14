-- 요청 삭제: 행을 지우지 않고 deleted_at 으로 숨김 (복구: deleted_at 을 비우면 됨)
alter table requests add column deleted_at timestamptz;
grant update (deleted_at) on requests to anon, authenticated;
