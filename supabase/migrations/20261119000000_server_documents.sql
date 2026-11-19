-- 시안픽 서버 영속 저장소 (사용자·업체·스튜디오 프로필·프로젝트·로그)
-- 서버(API 라우트)에서만 service_role 키로 접근한다.
-- RLS 를 켜고 정책을 만들지 않으므로 anon / authenticated 키로는 어떤 접근도 불가능하다.
CREATE TABLE IF NOT EXISTS kv_documents (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE kv_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON kv_documents FROM anon, authenticated;
