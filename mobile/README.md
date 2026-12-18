# 문장사이

RYTA, the LAB, 두 번 울린 종을 읽는 작품별 단건 구매 방식의 분기형 스토리 앱입니다. Expo와 React Native를 사용합니다.

## 실행

Node.js 22.13 이상을 사용하는 환경에서 이 디렉터리를 열고 실행합니다.

```sh
npm ci
npm start
```

웹과 Expo Go에서는 무료 미리보기만 가능합니다. 결제는 네이티브 모듈이 포함된 iOS 및 Android 빌드에서 테스트하세요. 작품별 진행과 소지품은 각 선택 후 기기에 저장됩니다. 구매 복원은 스토어의 소장권을 확인하며 다른 기기의 진행 기록을 가져오지는 않습니다.

## Supabase 연결

기본 빌드는 [Supabase 프로젝트](https://supabase.com/dashboard/project/wjuchinjswbgafmnsraz)의 공개 목록을 불러옵니다. EXPO_PUBLIC_STORY_STORE_URL은 비워 둡니다. 서재는 목록과 표지만 읽습니다. 미리보기와 본편은 각각 작품별 JSON과 삽화, 음악, 효과음을 함께 내려받습니다. 모바일은 파일 크기와 MD5를 확인한 뒤 기기에 저장합니다. 웹은 해당 탭에서 읽는 동안만 보관합니다. 기기에 저장한 콘텐츠는 추출될 수 있습니다.

- [DB 스키마](../supabase/story_catalog.sql)는 이미 적용했습니다. authors에 고유 slug와 display_name을 등록하고 stories.author_id에 해당 UUID를 연결합니다. 필명 변경 시 slug와 UUID를 유지하면 작가별 페이지 주소와 작품 목록이 유지됩니다. 작가 정보는 앱을 다시 열 때 갱신됩니다.
- 원고나 미디어를 수정할 때 version을 올리고 `npm run release:stories`를 실행합니다. 미디어 업로드를 먼저 완료하세요. `node --experimental-strip-types scripts/story-sql.mjs LastSignal` 출력을 검토한 뒤 Supabase MCP execute_sql로 실행합니다. 본편이 포함되므로 SQL 출력은 공개하거나 커밋하지 않습니다. 신규 작품은 즉시 공개되고 기존 작품은 공개 상태와 작가를 유지합니다. 반환 행이 없으면 버전과 SKU를 확인합니다.
- `node --experimental-strip-types scripts/check-stories.mjs`로 배포된 무료 구간 일치 여부와 무증빙 접근 차단을 검사합니다.
- [story-download](../supabase/functions/story-download/index.ts)는 스토어 증빙을 직접 검사합니다. Supabase Edge Function Secrets에 iOS용 APPLE_ROOT_CA_BASE64(Apple Root CA G3 DER의 base64), APPLE_APP_ID(숫자), APPLE_IAP_KEY, APPLE_KEY_ID, APPLE_ISSUER_ID를 설정합니다. Android는 아래의 Workload Identity Federation 설정을 사용합니다. 비밀값은 앱 환경변수에 넣지 않습니다. GET 응답은 플랫폼별 설정 여부만 나타냅니다. 기본값은 운영 거래만 허용합니다. Apple 심사와 TestFlight에는 ALLOW_APPLE_SANDBOX=true, Google 라이선스 테스터에는 ALLOW_PLAY_LICENSE_TESTS=true를 별도로 설정합니다. 이 옵션을 켜면 스토어가 검증한 해당 테스트 구매에도 본편을 제공합니다. Apple은 같은 환경에서 수신한 서명과 서버 재조회 결과를 모두 검증합니다. Google은 구매 완료 및 미소비 상태를 검사합니다. 결제 서버의 GET 응답은 실제 키 유효성이나 결제 성공을 보장하지 않습니다. 현재 계정 연동이 없으므로 유효한 구매 토큰을 가진 사람이 사용할 수 있습니다.
- Android 서버는 [play-auth.ts](../supabase/functions/story-download/play-auth.ts)에서 문장사이 전용 Supabase Auth 사용자의 서명된 JWT를 Google STS로 교환합니다. Google 서비스 계정 JSON 키는 사용하지 않습니다. 비밀번호 없이 만든 전용 계정에는 수신할 수 없는 `play-<uuid>@munjangsai.invalid` 주소와 관리자가 지정한 `app_metadata.workload=story-download`가 필요합니다. 서버가 생성한 일회용 링크는 메일로 보내지 않으며 인증 직후 해당 세션의 갱신 토큰을 폐기합니다.
- `PLAY_WIF_SUBJECT`에는 위 계정의 UUID를 지정합니다. Google OIDC 제공자의 발급자는 해당 프로젝트의 /auth/v1, 대상은 authenticated, google.subject는 assertion.sub입니다. 제공자 조건에서 sub가 위 UUID이고 app_metadata.workload가 story-download이며 role이 authenticated인지 모두 검사합니다. 해당 subject 하나에만 전용 서비스 계정의 Workload Identity User 역할을 연결합니다. 일반 사용자와 풀 전체에 부여하지 마세요.
- Google Play 조회 토큰은 10분 유효하며 같은 실행 환경에서만 최대 9분 재사용합니다. 구매 상태는 매번 Play에 조회합니다. 토큰 교환과 구매 API 권한을 확인한 뒤 `PLAY_WIF_ENABLED=true`로 활성화합니다. 장애 시 false로 바꾸면 Android 구매와 본편 재다운로드가 중지됩니다. 별도 실행 환경이 동시에 인증하면 일회용 링크 충돌이나 Supabase Auth 요청 한도에 걸릴 수 있으므로 출시 전 동시 다운로드 테스트를 진행하세요.

### 작품 미디어 배포

공개 버킷 story-preview에는 표지와 미리보기용 파일 및 공통 효과음만 둡니다. 비공개 버킷 story-media에는 본편의 전체 미디어를 둡니다. 경로는 작품ID/버전/파일명입니다. 본편은 구매 또는 테스트 코드를 확인한 뒤 DB에 등록된 경로만 1시간 동안 서명합니다. 같은 버전을 덮어쓰지 않습니다.

1. mobile에서 `node --experimental-strip-types scripts/upload-media.mjs --prepare`를 실행합니다. 이번 배포에 허용할 경로, SHA-256, 30분 만료 시각이 들어간 `dist/story-upload/index.ts`가 생성됩니다. 프로젝트 루트 .local/credentials의 업로드 토큰 파일은 공개하지 않습니다.
2. 생성된 index.ts를 Supabase MCP로 story-media-import에 한시 배포합니다. 자체 토큰을 검증하므로 이때만 verify_jwt를 false로 설정합니다. `node --experimental-strip-types scripts/upload-media.mjs`로 업로드합니다.
3. 성공 여부에 관계없이 즉시 저장소의 [비활성 함수](../supabase/functions/story-media-import/index.ts)를 verify_jwt=true로 재배포합니다. 작품을 DB에 등록한 뒤 유효한 개발 코드로 `node --experimental-strip-types scripts/check-test-download.mjs --media`를 실행하면 세 작품의 파일을 대조합니다.

## 작품별 구매 설정

앱 ID는 두 플랫폼 모두 `games.theblack.projectt`입니다. App Store Connect에서는 비소모성 상품으로, Google Play Console에서는 소비하지 않는 일회성 상품으로 아래 ID를 등록합니다. 가격과 판매 지역은 스토어에서 설정합니다.

| 작품 | 양쪽 스토어에서 사용할 상품 ID | 한국 정가 | 무료 구간의 마지막 장면 |
|---|---|---|---|
| 두 번 울린 종 | `games.theblack.projectt.lastsignal` | 5,500원 | 0005 |
| RYTA | `games.theblack.projectt.ryta` | 4,400원 | 0093 |
| the LAB | `games.theblack.projectt.thelab` | 4,400원 | 0055, 0062, 0071, 0200 중 한 곳 |

앱은 스토어에서 받은 현지 가격을 표시합니다. 앱 시작과 포그라운드 복귀, 구매 완료, 구매 복원 시 활성 구매 내역을 확인합니다. 앱이 새로 시작되고 구매 내역을 확인할 수 없으면 본편은 잠기며 저장 기록은 유지됩니다. 두 스토어 간 소장권은 연동되지 않습니다. 내장 콘텐츠는 기기에서 권한을 확인합니다. 원격 작품은 기기 구매 확인 후 서버의 검증을 통과해야 본편을 내려받습니다.

출시 전 Apple 샌드박스 및 Google Play 라이선스 테스터의 테스트 결제 수단으로 세 작품을 각각 구매하고, 다른 작품이 잠겨 있는지 확인합니다. 취소, 승인 대기, 재설치 후 동일 계정의 복원, 환불 후 잠금과 진행 보존을 확인합니다. 가격 조회에 실패하면 다시 불러오기를 사용할 수 있습니다.

## 소지품 공개 여부

작품별 `Item_Definition.csv`의 `Is_Show`가 `True`이고 이름이 있으며 보유량이 양수인 경우에만 표시합니다. `Item_type`이 0이면 보유 여부만, 1이면 수량도 표시합니다. 2(화폐)와 3(반복 선택 기록)은 소지품에서 제외합니다. 신뢰·동행·약속처럼 분기에만 쓰는 값은 `Is_Show=False`로 선언해도 저장과 선택지 판정에 그대로 쓰입니다.

## 챕터 음악과 효과음

각 작품의 `Resource.csv`에서 `BGM`과 `SFX`에 확장자를 뺀 파일명을 입력합니다. 음악은 `bgm_`으로 시작하고, 공용 효과음은 `fx_`로 시작합니다. 공용 음원은 Unity의 `Resources/Sound/Shared`, 나머지는 `Resources/Sound/작품ID`에 둡니다. 내장 작품의 곡 제목과 순서는 `stories/<작품ID>.json`의 `music`에서 관리합니다.

`scripts/sfx-anchors.json`에 장면별로 본문에서 한 번만 나오는 문구를 적으면 첫 글자가 찍힐 때 효과음이 재생됩니다. 문구를 비워 두려면 해당 키를 생략합니다. 이 경우 장면 시작과 함께 재생됩니다. 바로 앞 장면과 같은 계열의 소리는 연속 재생을 건너뜁니다. 아래 원고 변환 명령으로 음원과 장면 데이터를 함께 갱신합니다.

## 이미지 교체와 커밋

교체할 원본은 저장소 루트의 [`artwork/`](../artwork/)에 있습니다. 기존 그림의 파일명과 대소문자를 유지하면 장면 연결을 그대로 쓸 수 있습니다.

| 이미지 | 교체할 파일 |
| --- | --- |
| RYTA·the LAB 본문·엔딩 삽화 | `artwork/RYTA/`, `artwork/theLAB/`. 본문 연결은 작품별 `Resource.csv`의 `Illustration`, 추가 장면·엔딩 연결은 `mobile/stories/`의 작품 JSON에서 관리합니다. |
| RYTA·the LAB 표지·아이템 | 각 작품 폴더의 `cover.png`와 `artwork/Items/` |
| LastSignal 삽화·표지 | `artwork/LastSignal/`의 JPG. 파일명은 `LastSignal-v4/LastSignal/story.json`의 `assets`에서 확인합니다. 아틀라스를 다시 잘라야 할 때는 `node LastSignal-v4/production/export.mjs`를 사용합니다. |
| 앱 아이콘·시작 화면 | `artwork/app/`. 스토어 앱에 반영하려면 새 앱 빌드가 필요합니다. |
| 웹사이트 배너·아이콘 | `artwork/website/`. 웹 배포 브랜치는 `codex/munjangsai-site`입니다. |

자동 배포가 연결되면 교체한 `artwork/` 원본을 `main`에 커밋·푸시하는 것만으로 운영 앱의 작품 이미지와 웹 이미지가 갱신됩니다. 로컬에서 확인하려면 저장소 루트에서 `python3 artwork/sync.py`를 실행합니다. 장면 연결을 바꿨다면 해당 `Resource.csv`나 `mobile/stories/*.json`도 포함합니다. Unity에서 생성한 새 `.meta` 파일도 함께 커밋합니다.

### 자동 배포 연결

Vercel 운영 프로젝트의 서버 환경 변수로 배포 권한을 한 번 연결합니다. 운영실 **이미지 발행 키** 탭에서 작성자의 GitHub 계정 ID를 선택하고 키를 발급합니다. 발급 직후 한 번만 표시되는 개인키를 작성자별 GitHub Actions 시크릿 `ARTWORK_KEY_<GitHub 계정 ID>`에 저장합니다. GitHub에는 발행 요청을 서명하는 작성자 키만 등록합니다.

- `ARTWORK_PUBLISHERS`에 발행 권한을 가진 GitHub 계정의 숫자 ID를 쉼표로 구분해 넣습니다. 서버가 GitHub OIDC 공개키로 서명, 저장소, `main`, 워크플로, 실행 계정을 검증합니다.
- `ARTWORK_TRUSTED_SHA`는 검토한 `main` 코드의 전체 커밋 SHA입니다. 서버는 이 기준 이후 기존 `artwork/` 이미지 수정만 자동 발행합니다. 배포 코드나 대상 파일 목록을 바꿀 때는 운영자가 새 기준 커밋을 검토한 뒤 이 값을 갱신합니다.
- `ARTWORK_REQUIRE_VERIFIED_COMMIT=1`을 추가하면 `main`의 최신 커밋이 GitHub에서 서명을 검증했고 등록된 계정으로 연결된 경우에 발행합니다.
- `ARTWORK_SUPABASE_TOKEN`은 문장사이 프로젝트의 **Database** 및 **Edge Functions**에 읽기·쓰기 접근을 허용하는 범위 제한 토큰입니다.
- `ARTWORK_VERCEL_TOKEN`은 문장사이 운영 프로젝트를 배포할 수 있는 팀 범위 토큰입니다.

서버는 요청마다 등록된 공개키로 서명을 확인하고, 서명한 키가 실행한 GitHub 계정에 속하는지 대조합니다. 운영실에서 폐기하면 그 키로 들어오는 다음 요청부터 차단합니다. 같은 작성자에게 새 키를 발급하면 이전 키도 함께 폐기됩니다. 이미 끝난 발행은 운영본에 남습니다.

[`Publish artwork`](../.github/workflows/artwork-release.yml)는 작품 원본·아이템·웹 이미지가 `main`에 푸시되면 실행됩니다. 앱용 다국어 팩을 운영본과 비교해 내용이 달라진 작품만 버전을 올리고, 파일 업로드와 검증이 끝난 뒤 앱 카탈로그를 갱신합니다. 그다음 웹 미리보기와 정적 이미지를 Vercel 운영 사이트에 배포합니다. Actions 화면에서 `Run workflow`를 누르면 `publish`를 켜기 전까지 빌드와 테스트만 실행합니다.

`artwork/app/`의 앱 아이콘과 시작 화면은 네이티브 빌드에 포함되므로 새 스토어 릴리스가 필요합니다.

## 원고 수정

모바일 삽화는 각 작품의 `Resource.csv`에서 `Illustration`으로 지정합니다. [삽화순서.csv](../manuscript/삽화순서.csv)에 작품과 장면 ID별로 한 줄씩 넣습니다. 순서는 `이미지-텍스트`, `텍스트-이미지`, `텍스트-이미지-텍스트` 중 하나입니다. 중간에 넣는 경우에만 ‘삽화 직전 문구’에 본문에 한 번만 등장하는 문장 끝부분을 문장부호까지 입력합니다. 타이핑, 즉시 표시, 지난 장면에 같은 순서가 적용됩니다.

원본 CSV는 `../Project-T/Assets/Resources/Table/{RYTA,theLAB}`에 있습니다. 본문, 선택 조건, 결과 확률, 아이템 변화, 엔딩을 수정한 뒤 아래 명령으로 모바일 데이터와 삽화를 갱신합니다. 변환에는 Python 3과 Pillow가 필요합니다. 앱 실행에는 Python이나 Unity가 필요하지 않습니다.

```sh
python3 scripts/import_stories.py
npm run stories
python3 ../tests/test_story_tables.py
npm test
npm run typecheck
npm run lint
```

확장판은 RYTA의 오로라·로도드 숲·분수대 경로와 the LAB의 연구소 후반부를 포함하며 작품마다 결말이 24개입니다. 확장 장면을 고칠 때는 저장소 루트의 `manuscript/RYTA` 또는 `manuscript/theLAB`에서 해당 장을 수정하세요. 저장소 루트에서 해당 작품의 `python3 manuscript/RYTA/compile.py` 또는 `python3 manuscript/theLAB/compile.py`를 실행한 뒤 위의 모바일 변환과 검사를 진행합니다. RYTA 컴파일러는 Git 커밋 `e3a38676`의 표에서 시작하므로 RYTA CSV에만 직접 쓴 변경은 재생성할 때 사라집니다.

[the LAB 원고](https://docs.google.com/spreadsheets/d/1j0eUjWVQxvgzUx2DrZRvJ8K4_h9K3V77tQY7sK3OEuo/edit)

## 새 작품을 서버에 추가하기

[편지 예제](examples/Letter/story.json)를 복사해 작품마다 한 폴더를 만듭니다. 폴더에는 `story.json`과 그 파일에서 참조하는 그림·음원만 둡니다. 새 작품을 앱 소스나 내장 목록에 추가할 필요는 없습니다.

```sh
# 예제 한 작품을 배포용 폴더로 변환
npm run packs -- dist/letter examples/Letter
# 전체 원격 카탈로그를 만들 때는 판매할 모든 작품 폴더를 함께 지정
npm run packs -- dist/release originals/*
# 기존 CSV 기반 리타와 더랩도 함께 넣기
npm run packs -- dist/mixed --bundled examples/Letter
# 리타와 더랩만 변환
npm run packs
```

기본 출력은 `dist/packs/`입니다. 배포할 때마다 새 출력 디렉터리를 사용하세요. `public/`의 파일만 공개하고 `private/`는 접근이 제한된 스토리지에 둡니다. 개별 파일을 먼저 올리고 마지막으로 `public/catalog.json`을 교체합니다. 단일 페이지 웹 호스팅에서는 `/book/*` 경로도 앱의 `index.html`로 연결합니다.

### 작품별 업로드와 미리보기 위치

한 작품만 추가할 때는 `npm run packs -- dist/letter examples/Letter`로 변환한 뒤 `public/Letter/1/`과 `private/Letter/1/` 두 폴더만 배포 루트의 같은 위치에 올립니다. 이때 단일 작품용 catalog.json을 전체 목록에 덮어쓰지 않습니다. 서버의 업로드 완료 작업에서 `npm run catalog -- 배포루트`를 실행하면 다른 원고 파일 없이 작품별 listing.json과 패키지를 확인해 통합 목록을 교체합니다. 새 버전이 불완전하면 이전 정상 버전을 사용합니다.

작품 JSON의 `store`에서 아래 두 필드로 미리보기의 시작과 끝을 지정합니다. 종료 장면은 해당 장면의 본문을 다 읽은 뒤 구매 안내가 나오는 위치입니다. 분기가 여러 개면 종료 장면을 배열에 더 넣습니다.

```json
{
  "previewStart": "Story_0000",
  "stops": ["Story_0093"]
}
```

`book.start`는 본편의 첫 장면입니다. 생략하면 Story_0000에서 시작합니다. `store.previewStart`를 생략하면 본편의 첫 장면을 따릅니다. 미리보기와 본편의 시작이 같으면 구매 시 진행 기록을 이어갑니다. 중간 발췌본이면 구매 후 본편의 첫 장면에서 시작하며 미리보기에서 얻은 물건과 재화도 초기화합니다. 발췌 장면에 진입 조건이 있는 경우 선택지를 진행할 수 있도록 해당 장면의 changes를 확인합니다.

### 작품 데이터 규격 1

- `id`는 영문·숫자·밑줄·하이픈으로 만든 고유 저장 슬롯입니다. 새 판을 올릴 때 `version`을 정수로 올립니다. 기존 사용자 기록이 참조하는 장면·선택지·아이템·결말 ID는 유지합니다.
- `title`은 서재의 제목, 설명, 색, 표지를 정합니다. `store`는 상품 ID, 장르, 상점 그림, 소개 문구, 구매 안내를 정합니다. 변환기가 시작 장면부터 각 종료 장면까지 모든 선택지와 확률 분기를 따라가며 `free` 목록을 생성합니다. 직접 지정한 경우에는 계산 결과와 일치해야 합니다. 미리보기에는 이 장면들의 다음 선택지와 유료 장면, 결말이 포함되지 않습니다.
- `assets`는 작품 안에서만 사용하는 이름과 파일을 연결합니다. 그림은 `file`과 `ratio`(가로/세로), 챕터 음악은 `file`과 `song`(곡명), 효과음은 `file`을 적습니다. 파일명은 영문·숫자·밑줄·하이픈과 소문자 확장자 하나를 사용합니다. 지원 형식은 jpg, png, webp, mp3, m4a, wav입니다.
- `book.scenes`에는 `book.start`부터 연결되는 장면을 둡니다. `text`, `toast`, `changes`, `choices`를 적습니다. `image`에는 그림 키 또는 null을 적습니다. `imageOrder`는 image-text, text-image, text-image-text 중 하나입니다. 중간 삽화는 `imageAfter`에 삽화 직전 문구를 지정합니다. `bgm`은 반복 음악, `sfx`와 `sfxAt`는 효과음과 시작 문구입니다. `book.inheritMusic`은 현재 장면 ID별로 이전 음악을 유지할 출발 장면 ID 배열을 받습니다.
- `cues`는 Story_ 뒤의 문자열을 키로 사용하며 [분할할 문구, 반응 1, 반응 2]를 담습니다. 표시할 괄호 등도 데이터에 포함합니다.
- `book.items`의 kind 0은 보유, 1은 수량, 2는 재화, 3은 반복 기록입니다. 공개 물건에만 `visible: true`를 주며 재화는 별도로 표시합니다. 첫 번째 재화가 대표 재화입니다. `changes`는 [아이템 ID, 증감량]의 배열입니다.
- 공개 소지품의 `details`는 선택 사항입니다. `{"type":"text","text":"쪽지 원문"}`, `{"type":"image","image":"letter","caption":"뒷면"}`, `{"type":"audio","sound":"rustle","label":"종이 소리"}`를 원하는 순서로 배열에 넣습니다. 이미지는 확대할 수 있고 caption은 선택 사항입니다. 소리는 효과음으로 등록한 파일을 사용합니다. 미리보기에서 획득할 수 있는 아이템의 상세 내용과 파일도 함께 공개됩니다.
- 기존 두 작품은 `stories/<작품>.json`의 `itemDetails`에 아이템 ID별 배열을 작성하고 CSV 변환 시 반영합니다. 독립 배포 작품은 `story.json`의 `book.items.<ID>.details`에 직접 작성합니다. 예시는 `../story-kit/sample/story.json`에 있습니다.
- 다시 선택할 수 있게 하려면 해당 선택지 객체에 `"important": true`를 넣습니다. 생략하거나 false이면 이전 저장 지점을 유지합니다. 분기 전체를 저장하려면 그 장면의 모든 선택지에 표시합니다. 리타와 더랩의 CSV 변환 시에는 `stories/<작품 ID>.json`의 `importantScenes` 목록이 이 역할을 합니다. 마지막으로 실행한 중요 선택 직전의 상태 하나만 보관하며, 돌아가면 그 지점을 비웁니다. 다시 고르면 새로 저장됩니다. 돌아가면 그 선택 이후 처음 발견한 결말의 기록만 사라집니다.
- 선택지의 `kind`는 Normal, Hidden, Dimmed입니다. `gate`, `first`, `second`는 null 또는 [아이템 ID, 비교 연산, 숫자 문자열]입니다. More, Less, Equal을 사용합니다. `results`에는 기본, first만 참, second만 참, 둘 다 참 순으로 네 그룹을 선언합니다. 가능한 각 그룹의 [목적지 ID, 확률] 합계는 100이어야 합니다. `book.endings`에 결말 제목·본문·good을 둡니다.
- 앱은 JSON과 지정된 형식의 리소스만 읽습니다. 기존 엔진에 없는 규칙이나 화면을 추가할 때는 앱 업데이트가 필요합니다.

### 별도 파일 서버를 사용하는 경우

1. `EXPO_PUBLIC_STORY_STORE_URL`에 별도 서버의 HTTPS 주소를 지정하면 Supabase 대신 해당 서버를 사용합니다. 개발용으로 리타와 더랩을 내장하려면 `npm run stories -- --bundled`를 사용합니다. 배포 전 `npm run release:stories`로 본편 내장을 해제합니다.
2. 공개 루트의 `GET /catalog.json`은 상점 소개와 표지 참조, 구매 및 미리보기 설정을 제공합니다. 무료로 미리 읽기를 누르면 해당 작품의 `/<id>/<version>/preview.json`과 전용 미디어만 요청합니다. 모바일에서는 작품별로 파일을 보관합니다. 웹은 미디어를 URL로 읽습니다. 구매 복원 시에는 서재에서 선택한 작품만 내려받습니다. 구매 여부는 매번 별도로 확인합니다.
3. [서버 다운로드 어댑터](scripts/store-download.mjs)를 같은 루트의 `POST /download`에 연결합니다. `storeDownload(request, { directory, verify, sign })`에서 directory는 public과 private을 담은 배포 루트입니다. verify는 플랫폼, 증빙, 상품 ID와 원 요청을 받아 서버에서 앱·구매자·상품·활성 상태를 검증한 후 `{ active: true, platform, sku }`를 반환해야 합니다. iOS는 transactionId, Android는 purchaseToken을 사용합니다. sign은 private 기준 상대 경로에 대해 다운로드가 가능한 임시 HTTPS URL을 반환합니다. 인증 정보와 서명 키는 앱에 넣지 않습니다. 테스트의 모의 검증기는 운영에 사용하지 않습니다.
4. 응답은 `{ pack, urls }`이며 urls는 파일명별 임시 URL입니다. 기기는 별도 폴더에서 모든 미디어의 크기와 MD5를 검사하고 저장 데이터와 호환되는 경우에만 새 판으로 전환합니다. MD5는 손상 검사용입니다. 파일 다운로드 실패 시 서재에서 재시도하거나 이미 설치한 이전 판을 읽을 수 있습니다. 저장 후에도 앱을 다시 열면 스토어 소장권 확인이 필요합니다.
5. 각 작품의 비소모성 상품을 양쪽 스토어에 등록하고 `store.sku`를 일치시킵니다. 신규 상품의 가격은 스토어에서 가져옵니다. 실결제 전 기기에서 구매·재설치 복원·환불·다운로드 중단을 점검합니다.

## 모바일과 태블릿 테스트 빌드

두 빌드는 같은 작품 ID, 구매 ID, 저장 형식을 씁니다. 같은 기기에 별도 앱으로 두 개를 설치하는 용도는 아닙니다. `eas.json`의 내부 배포 프로필은 다음과 같습니다.

| 프로필 | iOS | Android | 서재 / 본문 최대 폭 |
|---|---|---|---|
| mobile | iPhone | 휴대폰·폴더블 APK | 980 / 660 |
| tablet | iPad | 태블릿용 APK | 1080 / 736 |

```sh
npx eas-cli@latest build --profile mobile --platform all
npx eas-cli@latest build --profile tablet --platform all
```

로컬에서 프로필을 바꿀 때는 `EXPO_PUBLIC_READER_EDITION=tablet` 또는 `mobile`을 설정하고 Expo prebuild와 번들 생성을 같은 환경에서 실행합니다. 기존 Xcode 프로젝트를 재사용할 경우 기기 대상도 확인하세요. 내부 테스트용 프로필은 스토어 제출용 서명과 구분합니다. Android는 기종을 제한하지 않으며 태블릿에서도 창을 좁히면 한 열로 돌아갑니다.

화면 회전과 접힘 전환은 기종명 대신 안전 영역을 뺀 창 크기를 사용합니다. 가용 폭 700 이상에서 서재와 복수 선택지를 두 열로 놓습니다. 작품 소개는 그림과 글을 나란히 놓고, 본문은 데이터에 지정된 삽화 순서를 유지합니다. 검증 시 커버 화면과 펼친 화면을 오가며 현재 장면, 선택지, 소지품 버튼을 확인합니다.

Android SDK와 JDK 17이 준비된 로컬 환경에서는 `sh scripts/build-android-test.sh`로 두 테스트 APK를 만듭니다. 뒤에 `mobile` 또는 `tablet`을 붙이면 하나만 만듭니다. 빌드마다 JS 번들을 새로 만들어 프로필 변경이 Gradle 캐시에 가려지지 않게 합니다. 결과는 `dist/devices/<프로필>/`에 저장합니다. 로컬 APK는 개발용 키로 서명됩니다.

## 개발용 본편 다운로드

Expo 개발 모드와 내부 배포 mobile·tablet, 로컬 테스트 APK 및 personal-reader 빌드는 개발용 서재를 사용합니다. 기존 별도 파일 서버를 활성화하면 이 기능은 꺼집니다. 운영 빌드에서는 EXPO_PUBLIC_STORY_TEST와 EXPO_PUBLIC_PROJECT_T_PHONE_BUILD를 설정하지 않습니다.

1. 개발용 서재에서 로컬 파일 `../.local/credentials/story-test-code.local`의 코드를 붙여넣고 작품별 다운로드 또는 **본편 전체 다운로드**를 누릅니다. 미설치 작품이나 새 버전의 JSON과 미디어를 함께 받습니다. 기존 JSON 전용 설치본은 미디어를 받기 위해 한 번 다시 설치해야 합니다.
2. 모바일 기기는 내려받은 본편을 보관합니다. 웹은 새로고침하면 다시 받아야 합니다. 진행, 메모, 설치 경로는 운영용과 분리됩니다. 테스트 다운로드는 구매 기록을 만들지 않습니다.
3. 테스트 코드는 소지자가 사용할 수 있어 비공개로 관리합니다. 새 코드 발급 시 기존 로컬 파일을 안전한 곳으로 옮긴 뒤 `node scripts/create-test-code.mjs`가 출력한 등록 SQL을 Supabase MCP로 실행합니다. 서버에는 해시만 저장하며 기본 유효 기간은 30일입니다. 해당 행의 revoked_at을 now()로 변경하면 신규 다운로드를 차단합니다. 이미 받은 파일은 유지됩니다.
4. `npm run release:stories` 실행 후 `node --experimental-strip-types scripts/check-test-download.mjs`로 배포 데이터와 접근 제한을 검증합니다. 테스트 함수 story-test-download는 스토어 검증과 독립적으로 코드를 검사하며 공개된 세 작품의 현재 버전만 허용합니다.

## 스토리 변수

변수는 한 작품을 읽는 동안 여러 장면에서 공유합니다. 확인한 값은 진행 기록과 함께 기기에 저장됩니다. 이어 읽으면 복원되고, 새로 시작하면 초기화됩니다. 이전 장면은 그때의 값을 유지합니다. 중요한 선택으로 돌아가면 그 뒤에 설정한 값은 사라집니다.

### 원고에서 값 받기

장면 본문에서 독자가 입력할 위치에 `{input:ID|질문|기본값}`을 넣습니다. 기본값을 생략하면 빈칸으로 시작합니다. 앞부분을 다 읽으면 선택지 자리에 입력란이 뜹니다. 확인하면 같은 장면의 뒷부분이 이어지고, 원래 선택지가 나옵니다.

```text
기차가 멈추자 차장이 지도를 폅니다.

{input:도시|어디로 갈까요?|서울}“그럼 {도시}까지 한 장 드릴게요.”
```

다음 장면에 `{도시}에 도착했습니다.`를 쓰면 입력한 도시가 표시됩니다. 같은 ID로 다시 입력을 받으면 이전 값이 미리 채워집니다. 입력창 없이 정하려면 장면의 맨 앞에 `{set:도시|부산}`을 넣습니다. 예를 들어 서로 다른 선택으로 진입하는 두 장면에서 각각 다른 도시를 설정하면 합류한 장면에서 `{도시}`로 읽을 수 있습니다.

- 한 장면에 입력 또는 자동 설정 하나를 넣습니다. 중간 반응 선택지가 있는 장면은 입력 장면과 분리합니다. 명령 뒤에는 본문이 필요합니다.
- ID는 글자 또는 밑줄로 시작하고 글자, 숫자, 밑줄, 하이픈을 쓸 수 있습니다. 아이템 ID와 예약된 수량·호칭 ID는 피합니다. 입력값은 최대 64자이며 줄바꿈, 중괄호, 꺾쇠괄호를 쓸 수 없습니다.
- 같은 변수는 번역본에서도 같은 ID로 유지합니다. `이름`과 `name`은 같은 ID입니다. 번역본의 질문과 기본값은 언어에 맞게 작성합니다.
- the LAB은 `../manuscript/theLAB/ch06.txt`의 `Story_0461`에서 아이가 도토리를 내민 뒤에 입력합니다. 원고의 `{input:이름|아이가 당신을 뭐라고 부르면 좋을까요?|도토리}`를 옮기면 입력 위치가 바뀝니다. 원고 편집 후 CSV와 앱용 데이터, 번역 팩을 다시 생성합니다. 발행된 7·8판은 앱에서 해당 위치를 보완합니다.

| 원고에 넣는 표현 | 표시할 값 |
| --- | --- |
| `{호칭}` | the LAB에서 온실 제안을 수락하기 전이나 거절한 경우 ‘신님’, 수락한 뒤에는 ‘하늘님’처럼 표시. ‘님’을 따로 붙이지 않습니다. 일본어는 `{address_ja}`, 영어는 `{address_en}` 사용 |
| `{이름}님` | 설정한 이름에 ‘님’을 붙인 호칭. 영어·일본어 원고에서는 `{name}`, `{name}さま` 사용 |
| `{이름}(이)라는 이름` | 하늘이라는 이름 / 유나라는 이름 |
| `{이름}(아/야)!` | 하늘아! / 유나야! |
| `{수량}` | 현재 가방에 보이는 소지품의 수량 합계. 아이템 표시 문구에서는 해당 아이템의 보유 수량 |
| `{Item_acorn}` 또는 `{수량:Item_acorn}` | 등록된 아이템 ID의 현재 보유 수량. 미보유 시 0 |

본문, 선택지, 알림, 결말, 아이템 문구에서 사용합니다. 분기 조건, 선택지 ID, 미디어 경로는 치환하지 않습니다. 미등록 변수는 원문에 남고 치환한 값은 다시 해석하지 않습니다. 받침 처리는 한글 완성형의 마지막 음절 기준입니다.

## iOS 테스터 전체 작품 권한

배포 순서는 website 운영 사이트, Supabase의 story-download 함수, expo-iap이 포함된 iOS 스토어 빌드입니다. 운영실의 비공개 SQLite에 testers 테이블이 자동 생성됩니다. 기존 APPLE_ROOT_CA_BASE64와 APPLE_APP_ID를 사용하며 샌드박스는 ALLOW_APPLE_SANDBOX=true일 때만 허용합니다. 별도 개발용 서재와 Expo Go는 이 기능을 사용하지 않습니다.

1. 서재 → 설정 → 화면 아래의 테스트 ID를 길게 눌러 복사합니다. P는 운영용, S는 샌드박스용으로 각각 등록합니다.
2. 운영실 → 테스터 관리에서 ID와 선택 사항인 별칭을 입력하고 전체 작품 허용을 누릅니다.
3. 앱 설정에서 권한 다시 확인을 누르거나 앱을 다시 열면 현재 공개된 모든 작품이 내 서재에 표시됩니다. 본편은 작품을 열 때 내려받습니다.
4. 해제하면 다음 권한 확인 시 구매한 작품만 남습니다. 검증이 실패하거나 오프라인이면 테스트 권한을 적용하지 않습니다. 기존 파일과 진행 기록은 삭제하지 않습니다. 이미 발급한 미디어 서명 URL은 만료될 때까지 유효합니다.

실기기 검증 시 미등록 → 등록 → 본편 다운로드 → 해제 → 구매한 작품 유지 및 미구매 본편 차단 순으로 확인합니다. 같은 App Store 계정으로 재설치한 경우와 다른 계정으로 받은 경우도 확인합니다. Apple이 서명한 AppTransaction은 서버가 검증하며 원문을 로그나 운영실에 기록하지 않습니다. 서명 원문이 유출되면 재사용될 수 있으므로 테스트 ID만 전달합니다.
