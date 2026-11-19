-- 시안 이미지 저장용 공개 버킷 (읽기: 공개 URL / 쓰기: 서버 service_role 만)
-- storage.objects 에 INSERT 정책을 만들지 않으므로 anon / authenticated 키로는 업로드할 수 없다.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'sianpick-uploads',
  'sianpick-uploads',
  true,
  8388608,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;
