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

기본 빌드는 [Supabase 프로젝트](https://supabase.com/dashboard/project/wjuchinjswbgafmnsraz)의 공개 목록을 불러옵니다. EXPO_PUBLIC_STORY_STORE_URL은 비워 둡니다. 미리보기와 본편 JSON은 각각 요청할 때 받아 기기에 저장합니다. 앱에는 삽화와 음원이 포함되므로 미디어를 추가하거나 교체할 때는 앱도 업데이트해야 합니다. 기기에 저장한 콘텐츠는 추출될 수 있습니다.

- [DB 스키마](../supabase/story_catalog.sql)는 이미 적용했습니다. authors에 고유 slug와 display_name을 등록하고 stories.author_id에 해당 UUID를 연결합니다. 필명 변경 시 slug와 UUID를 유지하면 작가별 페이지 주소와 작품 목록이 유지됩니다. 작가 정보는 앱을 다시 열 때 갱신됩니다.
- 원고를 수정할 때 version을 올리고 `npm run release:stories`를 실행합니다. `node --experimental-strip-types scripts/story-sql.mjs LastSignal` 출력을 검토한 뒤 Supabase MCP execute_sql로 실행합니다. 본편이 포함되므로 SQL 출력은 공개하거나 커밋하지 않습니다. 신규 작품은 즉시 공개되고 기존 작품은 공개 상태와 작가를 유지합니다. 반환 행이 없으면 버전과 SKU를 확인합니다.
- `node --experimental-strip-types scripts/check-stories.mjs`로 배포된 무료 구간 일치 여부와 무증빙 접근 차단을 검사합니다.
- [story-download](../supabase/functions/story-download/index.ts)는 스토어 증빙을 직접 검사합니다. Supabase Edge Function Secrets에 iOS용 APPLE_ROOT_CA_BASE64(Apple Root CA G3 DER의 base64), APPLE_APP_ID(숫자), APPLE_IAP_KEY, APPLE_KEY_ID, APPLE_ISSUER_ID와 Android용 PLAY_SERVICE_ACCOUNT_JSON을 설정합니다. 비밀값은 앱 환경변수에 넣지 않습니다. GET 응답은 키 설정 여부만 나타냅니다. 운영용 증빙만 허용하며 판매 전 별도 테스트 환경에서 구매, 복원, 환불을 확인합니다. 현재 계정 연동이 없으므로 유효한 구매 토큰을 가진 사람이 사용할 수 있습니다.

## 작품별 구매 설정

앱 ID는 두 플랫폼 모두 `games.theblack.projectt`입니다. App Store Connect에서는 비소모성 상품으로, Google Play Console에서는 소비하지 않는 일회성 상품으로 아래 ID를 등록합니다. 가격과 판매 지역은 스토어에서 설정합니다.

| 작품 | 양쪽 스토어에서 사용할 상품 ID | 무료 구간의 마지막 장면 |
|---|---|---|
| 두 번 울린 종 | `games.theblack.projectt.lastsignal` | 0005 |
| RYTA | `games.theblack.projectt.ryta` | 0093 |
| the LAB | `games.theblack.projectt.thelab` | 0055, 0062, 0071, 0200 중 한 곳 |

앱은 스토어에서 받은 현지 가격을 표시합니다. 앱 시작과 포그라운드 복귀, 구매 완료, 구매 복원 시 활성 구매 내역을 확인합니다. 앱이 새로 시작되고 구매 내역을 확인할 수 없으면 본편은 잠기며 저장 기록은 유지됩니다. 두 스토어 간 소장권은 연동되지 않습니다. 내장 콘텐츠는 기기에서 권한을 확인합니다. 원격 작품은 기기 구매 확인 후 서버의 검증을 통과해야 본편을 내려받습니다.

출시 전 Apple 샌드박스 및 Google Play 내부 테스트에서 두 작품을 각각 구매하고, 다른 작품이 잠겨 있는지 확인합니다. 취소, 승인 대기, 재설치 후 동일 계정의 복원, 환불 후 잠금과 진행 보존을 확인합니다. 가격 조회에 실패하면 다시 불러오기를 사용할 수 있습니다.

## 소지품 공개 여부

작품별 `Item_Definition.csv`의 `Is_Show`가 `True`이고 이름이 있으며 보유량이 양수인 경우에만 표시합니다. `Item_type`이 0이면 보유 여부만, 1이면 수량도 표시합니다. 2(화폐)와 3(반복 선택 기록)은 소지품에서 제외합니다. 신뢰·동행·약속처럼 분기에만 쓰는 값은 `Is_Show=False`로 선언해도 저장과 선택지 판정에 그대로 쓰입니다.

## 챕터 음악과 효과음

각 작품의 `Resource.csv`에서 `BGM`과 `SFX`에 확장자를 뺀 파일명을 입력합니다. 음악은 `bgm_`으로 시작하고, 공용 효과음은 `fx_`로 시작합니다. 공용 음원은 Unity의 `Resources/Sound/Shared`, 나머지는 `Resources/Sound/작품ID`에 둡니다. 내장 작품의 곡 제목과 순서는 `stories/<작품ID>.json`의 `music`에서 관리합니다.

`scripts/sfx-anchors.json`에 장면별로 본문에서 한 번만 나오는 문구를 적으면 첫 글자가 찍힐 때 효과음이 재생됩니다. 문구를 비워 두려면 해당 키를 생략합니다. 이 경우 장면 시작과 함께 재생됩니다. 바로 앞 장면과 같은 계열의 소리는 연속 재생을 건너뜁니다. 아래 원고 변환 명령으로 음원과 장면 데이터를 함께 갱신합니다.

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
- 다시 선택할 수 있게 하려면 해당 선택지 객체에 `"important": true`를 넣습니다. 생략하거나 false이면 이전 저장 지점을 유지합니다. 분기 전체를 저장하려면 그 장면의 모든 선택지에 표시합니다. 리타와 더랩의 CSV 변환 시에는 `stories/<작품 ID>.json`의 `importantScenes` 목록이 이 역할을 합니다. 마지막으로 실행한 중요 선택 직전의 상태 하나만 보관하며, 돌아가면 그 지점을 비웁니다. 다시 고르면 새로 저장됩니다. 발견한 결말 기록은 유지됩니다.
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
