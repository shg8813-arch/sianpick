# 시안픽 (SianPick) — 시각디자인 시안 전달 & 고객 피드백 플랫폼 MVP

> **"시안을 보고, 고르고, 수정하고, 확정하는 가장 쉬운 방법"**  
> 디자인 스튜디오와 클라이언트 간의 비주얼 피드백, 버전 관리, 수정 횟수 보호, 토너먼트형 **시안 월드컵**을 제공하는 웹 애플리케이션입니다.

---

## 개편된 비즈니스 워크플로우

1. **클라이언트(업체) 관리**
   - 대시보드에서 클라이언트 **업체(Company)를 먼저 등록**합니다. (업체명, 담당자, 연락처, 메모 등)
   - 등록된 업체를 선택하여 해당 업체에 소속된 **디자인 프로젝트를 등록**합니다.

2. **디자인 항목(Design Items) 직접 작성 생성**
   - 프로젝트 상세 관리에서 프로젝트에서 납품할 구체적인 디자인 품목을 생성합니다.
   - **예시: 로고, 컵홀더, 메뉴판, 간판, 리플렛 등**
   - **자동화 프리셋 버튼 없이 디자이너가 원하는 항목명을 직접 텍스트로 입력하여 유연하게 생성**합니다.

3. **각 디자인 항목별 시안 등록 & 선택**
   - 각 디자인 항목마다 여러 개의 시안을 독립적으로 등록/관리합니다.
   - 고객 공유 페이지(`share/[shareToken]`):
     - 디자인 항목별 탭을 통해 깔끔하게 분리된 시안 열람.
     - 각 항목별로 **"이 시안 선택하기"** 지원.

4. **고객 선택시안 전용 페이지 (`/summary`)**
   - 고객이 각 디자인 항목별로 고른 대표 시안들을 한곳에 깔끔하게 카드 형태로 정리하여 보여줍니다.
   - 미선택 항목이 있을 경우 즉시 시안 선택으로 유도.
   - **최종 확정 승인**을 한 곳에서 수행 가능.

5. **DEMO MODE (즉시 실행 & 브라우저 저장)**
   - Supabase 계정이나 환경변수 설정이 없어도 로컬스토리지 기반으로 즉시 작동합니다.
   - 초기 샘플 업체(어반 포레스트), 프로젝트, 3개 디자인 항목(로고, 친환경 패키지, 쇼룸 메뉴판)과 각 시안들이 완벽히 세팅되어 있습니다.

---

## 데모 체험 링크 안내

- **메인 랜딩 페이지**: `http://localhost:3000/`
- **디자이너 관리자 대시보드 (업체 관리 & 프로젝트 목록)**: `http://localhost:3000/dashboard`
- **어반 포레스트 프로젝트 상세 (브랜딩/패키지)**: `http://localhost:3000/dashboard/projects/demo-project-urbanforest`
- **어반 포레스트 고객 전용 공유 화면**: `http://localhost:3000/share/urbanforest-sample-2026`
- **느와르 잉크 아틀리에 (타투이스트 전문 샘플)**: `http://localhost:3000/dashboard/projects/demo-project-tattoo-noir`
- **타투 고객 전용 도안 공유 화면**: `http://localhost:3000/share/tattoo-noir-sample`
- **타투 고객 선택 도안 모아보기**: `http://localhost:3000/share/tattoo-noir-sample/summary`
- **타투 시술 견적서 확인**: `http://localhost:3000/share/tattoo-noir-sample/estimate`

---

## 빠른 시작 방법 (Quick Start)

```bash
# 개발 서버 실행
npm run dev

# 또는 빌드 후 프로덕션 서버 실행
npm run build
npm run start
```
브라우저에서 `http://localhost:3000`으로 접속합니다.

---

## 보안 및 배포 설정

| 환경변수 | 필수 | 설명 |
|---|---|---|
| `AUTH_SECRET` | 운영 필수 | 세션 쿠키 서명 키 (16자 이상). 없으면 로그인이 필요한 API가 잠깁니다. `openssl rand -base64 32` |
| `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | 운영 권장 | 설정하면 서버 데이터가 Supabase `kv_documents`에 영구 저장됩니다. 미설정 시 파일 저장(Vercel에서는 `/tmp`, 재시작 시 초기화). |

- 비밀번호는 scrypt 해시로 저장되며, 비밀번호 재설정은 관리자만 수행합니다 (관리자 페이지).
- 디자이너/관리자 API는 로그인 세션(쿠키)이 필요합니다. 고객은 공유 링크 토큰으로 선택·댓글·수정요청만 반영할 수 있습니다.
- Supabase 사용 시 `supabase/migrations/20261119000000_server_documents.sql`을 먼저 실행하세요 (RLS 활성, 서버 키로만 접근).

### 데이터 격리 · 이미지 저장

- 프로젝트·업체·스튜디오 프로필은 **소유 디자이너별로 격리**됩니다. 다른 계정의 데이터는 조회·수정·삭제할 수 없고(404/403), 공유 토큰은 전역에서 고유해야 합니다. 관리자는 전체를 볼 수 있습니다.
- 소유자 개념 이전의 기존 데이터는 로드 시 자동 보정됩니다: `ownerId` 없음 → `knitfilm-designer`, 샘플(`demo-designer-id`) → `demo-designer`.
- Supabase 설정 시 업로드 이미지는 공개 버킷 `sianpick-uploads`에 저장되고 JSON에는 URL만 남습니다. 서버는 저장 시 base64 이미지(PNG/JPEG/WebP/GIF)를 자동으로 Storage로 옮깁니다. SVG는 보안상 data URL로 유지됩니다.
- 기존 데이터의 base64 이미지는 관리자 로그인 후 `POST /api/admin/migrate-images` 한 번으로 일괄 이전할 수 있습니다 (재실행 안전).
- 적용할 SQL: `20261119000000_server_documents.sql`, `20261119000100_storage_bucket.sql`
