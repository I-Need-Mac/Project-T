# 문장사이 심사 준비 기록

2026-12-14 기준 · 1.0.0 빌드 2 · `games.theblack.projectt`

[App Store Connect](https://appstoreconnect.apple.com/apps/6847048825/distribution/ios/version/inflight) · [Google Play Console](https://play.google.com/console/u/0/developers/8525622207199624839/app/4974724561338460802/app-dashboard) · [Android 내부 테스트](https://play.google.com/apps/internaltest/4701015874693981802)

## 결제 확인표

앱 다운로드와 미리보기는 무료입니다. 본편은 각 스토어에서 작품별로 한 번 구매하며, 서로 다른 스토어 간 구매 내역은 공유하지 않습니다.

| 작품 | 상품 ID 끝부분 | Apple 상품 번호 | 한국 가격 | Apple 일본 가격 | Google 일본 가격 |
|---|---|---|---:|---:|---:|
| RYTA | ryta | 6847051698 | ₩4,400 | ¥500 | ¥600 |
| the LAB | thelab | 6847052422 | ₩4,400 | ¥500 | ¥600 |
| 두 번 울린 종 | lastsignal | 6847053072 | ₩5,500 | ¥500 | ¥740 |

| 확인 항목 | Apple | Google |
|---|---|---|
| 내부 테스트 | TestFlight 빌드 2 | 내부 테스트 버전 코드 2 |
| 서버 인증 | 샌드박스 테스트 알림 조회 HTTP 200 | 단기 토큰으로 세 상품 모두 ACTIVE 조회 |
| 유효하지 않은 구매 증빙 | 세 작품 차단 | 세 작품 차단 |
| 테스트 구매, 본편 설치, 구매 복원 | 기기 확인 대기 | 빌드 2 에뮬레이터에서 RYTA 통과 |
| 환불 후 접근 제한 | 확인 대기 | 확인 대기 |

## 기기 테스트 순서

1. iPhone은 TestFlight에서 문장사이 빌드 2를 설치합니다. Android는 라이선스 테스터로 지정한 계정으로 내부 테스트에 참여해 Play 스토어에서 설치합니다. 두 기기 모두 앱을 완전히 종료한 뒤 다시 실행합니다.
2. 상점에서 각 작품을 선택합니다. iPhone에서는 구매 전에 작품명, 가격, 구매 버튼이 함께 보이도록 세로 화면을 한 장씩 저장합니다. 결제창이나 계정 정보는 담지 않습니다.
3. 구매를 한 번 취소하고 본편이 열리지 않는지 확인합니다. **Apple은 테스트 환경이 확인되고 Google은 ‘테스트 카드, 항상 승인’이 선택된 경우에만** RYTA 구매를 완료합니다. 일반 결제수단이 보이면 중단합니다.
4. 본편 설치 후 무료 구간을 넘어 읽을 수 있는지 확인합니다. 나머지 두 작품은 잠겨 있어야 합니다. 앱을 다시 열고 미구매 작품의 상세 화면에서 구매 복원을 실행합니다. 같은 스토어 계정으로 RYTA만 복원되어야 합니다. 기존 기기의 저장 데이터는 지우지 않습니다.
5. 테스트 환불 또는 구매 취소 후 스토어 동기화가 끝나면 새 본편 다운로드가 차단되는지 확인합니다. 시간, 운영체제, 작품명, 결과만 기록하고 영수증 원문과 토큰은 기록하지 않습니다.

## Apple

- 한국어와 일본어의 iPhone 스크린샷이 각각 5장씩 처리 완료됐습니다. 지원 URL, 개인정보 처리방침, 게시된 개인정보 라벨, 연결된 유효 빌드 2를 확인했습니다. 공개는 수동입니다.
- Apple 판매 지역은 중국 본토만 제외한 174개입니다. 한국, 일본, 홍콩, 마카오, 대만을 포함합니다. 중국 본토는 보안 평가와 AI 콘텐츠 배포 관련 신고, 게임 승인 자료를 확인한 후에만 재검토합니다.
- 심사 제출 `1bbdb76c-0ad4-45c4-a251-929655711827`에 앱 1.0.0 빌드 2와 비소모성 구입 3개를 함께 보냈습니다. 2026-12-14 21:48에 제출했고 상태는 `WAITING_FOR_REVIEW`입니다. 심사 승인 후 수동으로 출시합니다.
- 심사용 이미지 3장의 Apple 처리 상태는 모두 `COMPLETE`입니다. iPhone 17 Pro Max 시뮬레이터의 별도 개발 서재에 실제 선택 기록을 불러와 무료 구간 이후 장면을 촬영했습니다. 가격이나 테스트 결제 결과를 합성하지 않았습니다. StoreKit 로컬 결제는 iOS 26.5에서 SKInternalErrorDomain Code 3으로 가격을 불러오지 못했습니다.

| 본편 | 심사 이미지 | 무료 범위 밖 저장 지점 |
|---|---|---|
| RYTA | [분수대](apple-review/ryta.png) | Story_0097 |
| the LAB | [연구원과 대화](apple-review/thelab.png) | Story_0066 |
| 두 번 울린 종 | [인계지](apple-review/lastsignal.png) | Story_0007 |

## Google Play

- `will@jqklabs.com`으로 내부 테스트 초대를 수락했습니다. Play Console에서 내부 테스트 빌드 2가 활성 상태이고 이 계정의 테스터 목록이 선택됐음을 확인했습니다.
- 초대 수락 후 Google Play 다운로드 링크와 Android 14 에뮬레이터의 스토어가 앱을 찾지 못했습니다. Play 스토어에서 선택한 계정도 라이선스 테스터 계정과 일치합니다. 내부 앱 공유 약관 동의 후 동일 AAB를 업로드했으나 Google은 앱을 먼저 게시해야 한다는 오류를 반환했습니다. 내부 테스트 트랙은 활성 상태이며 Play 스토어를 통한 설치는 아직 확인하지 못했습니다.
- 동일한 빌드 2 AAB를 bundletool로 APK로 만들어 테스트 에뮬레이터에 직접 설치했습니다. RYTA 결제창의 Test card, always approves와 청구되지 않는 테스트 주문을 확인하고 승인했습니다. Google 결제 성공, Supabase 검증 HTTP 200, 본편 설치와 읽기 화면, 구매 복원 성공 문구를 확인했습니다. RYTA 한 편만 서재에 표시됐으며 앱 재실행 후에도 이어 읽기가 유지됐습니다. 프로모션 코드나 실결제를 사용하지 않았습니다.

- 계정 소유자가 [프로모션 코드](https://play.google.com/console/u/0/developers/8525622207199624839/app/4974724561338460802/promotions)에서 서비스 약관을 수락해야 합니다. 승인된 발급 범위는 작품별 최대 3개, 총 9개입니다. 아직 발급하지 않았습니다.
- 심사에 쓸 코드가 실제 심사 계정과 대상 국가에서 등록 가능한지, 유효기간이 심사에 충분한지 확인합니다. 재심사 전에 소진되거나 만료된 코드를 교체합니다. 코드는 Play Console의 제한된 심사 안내란에만 입력합니다.
- 일회성 상품 결제는 제한된 콘텐츠에 해당합니다. 무료 접근을 확인하기 전에 전체 접근을 보장하는 확인란을 선택하지 않습니다. 접근 안내를 저장한 후 타겟층 16~17세와 18세 이상, 데이터 보안 초안을 차례로 마무리합니다.

### 심사 안내 영문 초안

세 작품의 유효한 코드를 확보한 뒤에만 아래 문구와 작품별 코드를 함께 사용합니다.

No app login is required. Open Settings and select English. In Store, choose a story to read its free preview. Each full story is a separate one-time purchase. Redeem one unused Google Play code per title with the same Play account used to install the app. Reopen the app, select Restore purchases on a story page, then open My stories to download the full stories. An internet connection is required. No payment is needed when redeeming a valid code.

## 2026-12-15 Android 출시 준비

Play Console 대시보드에서 앱 설정 11개 중 8개 완료를 확인했다. 빌드 2의 구매 테스트 결과는 빌드 3에 적용하지 않는다. [한국어·일본어 출시 노트](google-play-release.txt)는 콘솔 입력용 초안이다.

### 확인한 항목

- 운영 상점의 상품 ID 3개가 등록 자료와 일치한다. Android 결제 준비 API가 true로 응답했다. 실제 구매나 결제 취소는 실행하지 않았다.
- 운영 미리보기는 RYTA 7판 47장면, the LAB 7판 35장면, 두 번 울린 종 8판 10장면이다. 미디어 55개 모두 배포 데이터의 크기와 MD5가 일치했다.
- 로컬 콘텐츠의 한국어·일본어·영어 경로에서 작품별 결말 24개, 24개, 30개를 검증했다. 린트와 타입 검사, 자동 테스트 75개, 한국어·일본어 등록 자료 검사를 통과했다.

### 콘솔에서 남은 순서

1. 계정 소유자가 위 프로모션 코드 페이지에서 약관을 검토한다. 현재 계정의 동의 버튼은 비활성화돼 있다. 코드 발급과 무료 접근 확인 전까지 앱 액세스 안내를 확정하지 않는다. 빌드 3의 운영 설정에서는 개발용 서재 코드를 사용할 수 없다.
2. 로그인 세부정보를 완료한 뒤 타겟층(16~17세, 18세 이상)을 설정한다. 데이터 보안 미리보기에서 타겟층 입력 전에는 저장할 수 없음을 확인했다.
3. 아래 데이터 보안 변경안을 검토하고 콘솔에서 저장 상태를 재확인한다. 이번 작업에서 최종 신고를 제출하지 않았다.
4. 빌드 3을 내부 테스트에서 설치하고 결제 취소, 구매, 다운로드 중단 후 재시도, 복원, 환불 후 재다운로드 차단을 확인한다. 대상 국가와 출시 트랙, 심사 안내의 코드 유효성을 확인한 뒤 제출한다.

### 빌드 3 데이터 보안 검토안

| 데이터 | 앱과 서버에서 확인한 처리 | 제안 |
|---|---|---|
| 앱 상호작용 | 앱 실행, 작품별 읽기 진도 10% 단위, 다운로드 결과와 결말 도달을 집계한다. | 필수, 앱 기능 및 분석, 비일시적 |
| 구매 내역 | 검증용 구매 토큰과 별개로 구매 성공 이벤트와 작품 ID를 통계에 기록한다. | 구매 시 선택, 앱 기능·사기 예방 및 분석, 비일시적 |
| 대략적 위치 | 서버가 접속 국가 코드를 기록한다. GPS를 요청하지 않는다. | 필수, 분석, 비일시적 |

[앱 이벤트](../src/story/metrics.ts)와 [서버 통계](../../website/lib/metrics.js)를 함께 확인했다. 통계는 IP와 기기 유형의 해시로 중복을 구분하며 최근 30일을 벗어난 행은 다음 집계 시 삭제한다. 이 해시의 기기 또는 기타 ID 해당 여부와 [개인정보처리방침](https://munjangsai-reader.vercel.app/privacy)의 삭제 요청 경로도 함께 검토한다. [Google 데이터 보안 안내](https://support.google.com/googleplay/android-developer/answer/10787469?hl=ko)

### 로컬 출시 후보 1.0.0 (3)

- [서명된 AAB](../dist/android-release/Munjangsai-1.0.0-3.aab) · [스토어 자료 ZIP](../dist/android-release/Google-Play-KO-JA.zip) · [SHA-256](../dist/android-release/SHA256SUMS)
- games.theblack.projectt, target SDK 36, 운영 서재 설정. Google Play 업로드 인증서 지문 일치, jarsigner 검증, bundletool 1.18.3 검증, 난독화 매핑 포함, 64비트 네이티브 라이브러리 16KB ELF 정렬 확인. 자체 서명 및 타임스탬프 미포함 경고가 있었다.
- Play Console에서 확인한 최신 활성 번들은 내부 테스트 2다. 빌드 3은 로컬에서만 생성했고 신규 업로드·심사 제출·공개는 하지 않았다.

## 2026-12-15 18:35 Android 내부 배포 완료

- [내부 테스트 출시 상세](https://play.google.com/console/u/0/developers/8525622207199624839/app/4974724561338460802/tracks/4701015874693981802/releases/3/details)에서 1.0.0 (3)이 활성 상태이고 내부 테스터에게 제공됨을 확인했다. 한국어와 일본어 출시 노트를 포함했다. 프로덕션 출시와 공개 심사 제출은 진행하지 않았다.
- 실제 업로드 파일은 [최종 AAB](../dist/android-3/Munjangsai-1.0.0-3.aab)이며 SHA-256은 `13e903b96572bb4ea5965deebe56328ac6109917fedc1c739036cf4775718bc5`이다. 앞서 만든 android-release와 android-current 폴더의 같은 이름 파일은 배포본이 아니다. 다음 업로드에서는 3보다 큰 버전 코드를 사용한다.
- 린트, 타입 검사와 자동 테스트 91개가 통과했다. bundletool 검증, 업로드 인증서 일치 및 64비트 ELF 16KB 정렬을 확인했다. 이 버전의 Play 설치와 구매·복원·환불은 기기에서 별도 검증해야 한다.
- 개발자 계정의 판매자 상태를 앱에 적용해 저장했다. 선택사항인 서비스 약관 URL은 비웠다. 데이터 보안에서 앱 상호작용과 대략적인 위치는 필수, 구매 내역은 선택으로 지정하고 세 항목에 분석 및 비일시적 처리를 반영해 임시저장 완료 알림을 확인했다.
- 대시보드 필수 설정은 12개 중 9개 완료다. 로그인 세부정보 → 타겟층 → 데이터 보안 최종 저장 순서로 남아 있다. 프로모션 생성 시 계속 계정 소유자의 약관 수락을 요구하고 동의 버튼이 비활성화된다. 코드 발급과 전체 접근 보장 선언은 하지 않았다.

## 2026-12-18 공개 출시

- [공통 설치 페이지](https://munjangsai-reader.vercel.app/download)와 [스토어 선택 화면](https://munjangsai-reader.vercel.app/download?choose=1)에 두 주소를 등록했다. 운영 API에서 두 플랫폼이 활성화됐고 각 스토어로 HTTP 302 이동을 확인했다.
- [Google Play](https://play.google.com/store/apps/details?id=games.theblack.projectt) 1.0.0 (3)은 12월 18일 09:16 프로덕션 100% 출시 상태였다. 한국어 상품 페이지와 기존 업로드 파일의 SHA-256을 확인했다.
- [App Store](https://apps.apple.com/app/id6847048825) 1.0.0 (4)를 기존 174개 지역에 수동 출시했다. App Store Connect 상태는 READY_FOR_SALE이며 한국, 일본, 미국이 판매 대상으로 설정돼 있다.
- iOS 빌드 4 이후 변경된 서재 진도와 상점 구매 버튼을 반영해 1.0.1 (5)를 만들었다. Android 빌드 3에는 해당 변경이 포함돼 있다. iOS 업데이트는 승인 후 자동 출시로 설정했다.
- [iOS 1.0.1 (5) IPA](../dist/testflight/build-5/app.ipa) SHA-256은 `fb1f6c5046f5ed993360d96537ef7d3e0f980489915a1dedff4ce4db438fa635`이다. 모바일 린트, 타입 검사, 자동 테스트 91개와 웹 테스트 32개, 한국어·일본어 스토어 자료 검사를 통과했다.
- 한국 App Store와 Google Play 상품 페이지에서 문장사이 제목과 HTTP 200 응답을 확인했다. 실제 기기에서 설치와 결제는 재검증하지 않았다.
- 12:02경 iOS 빌드 5의 VALID 상태를 확인하고 [App Store Connect](https://appstoreconnect.apple.com/apps/6847048825/distribution/ios/version/inflight)에 제출했다. 제출 ID `56b336b6-81bf-4192-ab3f-7875f82e2775`, 상태 WAITING_FOR_REVIEW, 출시 방식 AFTER_APPROVAL. 이전 심사의 미리보기 영상은 이번 제출에 첨부하지 않았다.

## 2026-12-18 1.0.1 업데이트

- 운영 사이트 munjangsai-reader.vercel.app에 운영실의 테스터 관리와 해시 조회 API를 배포했다. Vercel 배포 ID는 dpl_HMs54cg2KG3Q9KGqUzmyAwsroNPo다. 임시 ID의 등록과 해제, 공개 목록에서 테스터 목록 제외를 확인했다.
- Supabase story-download 버전 7을 배포했다. 기존 결제 준비 응답은 iOS와 Android 모두 true이며, 잘못된 AppTransaction은 HTTP 403으로 거절됐다. Apple 샌드박스가 활성화되어 있다. 실제 iPhone에서 Apple 서명으로 등록 및 해제하는 흐름은 아직 검증하지 않았다.
- [Android 1.0.1 (4)](../dist/android-4/Munjangsai-1.0.1-4.aab) SHA-256은 c8c339b1f43519adaa8301fa5956b8577206746ab836b5cff49343a1338570c3이다. 업로드 인증서 일치, bundletool, 서명, 64비트 ELF 정렬 검사를 통과했다. [Google Play 게시 개요](https://play.google.com/console/u/0/developers/8525622207199624839/app/4974724561338460802/publishing)에서 기존 대상 국가 100% 전체 출시 1건을 전송했다. 관리형 게시가 꺼져 있으며 전송 직후 자동 사전 검사 중이었다. Apple 테스트 ID 기능은 iOS 전용이다.
- [iOS 1.0.1 (6)](../dist/testflight/build-6/app.ipa) SHA-256은 62c44ad36946c272d312741510ddc4934bf91e44d63187ea305ad955e9e1c1d8이다. 서명과 버전, 식별자, JS 번들을 확인했다. Apple 업로드 ID는 4820e0f6-da0f-49f1-a10a-7a970e61ecfd다. 기존 빌드 5 심사를 개발자가 철회했고 15시 37분에 DEVELOPER_REJECTED 상태를 확인했다.
- 16시 00분에 빌드 6이 VALID로 바뀌어 [App Store Connect](https://appstoreconnect.apple.com/apps/6847048825/distribution/ios/version/inflight)에 재제출했다. 제출 ID는 f78763da-3940-4c10-b096-14dace892356이며 연결된 빌드 6, WAITING_FOR_REVIEW, AFTER_APPROVAL을 확인했다. [TestFlight](https://appstoreconnect.apple.com/apps/6847048825/testflight/ios) 기존 내부 그룹에서 IN_BETA_TESTING을 확인했다. 외부 그룹에는 제출하지 않았다.
- 16시 01분 Google Play 게시 개요에서 자동 검사 이후 4 (1.0.1) 전체 출시가 검토 중임을 확인했다. 두 스토어의 최종 승인과 공개 반영은 아직 확인되지 않았다.

## 2026-12-19 1.0.2 업데이트

- 운영 사이트에 계정번호 등록과 해제 기능을 배포했다. Vercel 배포 ID는 dpl_XuaKubMME8RKqaV5CjyKQLUnTBX6이다. 운영 story-download에서 임시 번호를 등록하고 iOS와 Android의 세 작품 다운로드를 확인했다. 번호나 해시만 보낸 요청, 다른 설치 키, 해제 후 요청은 거절됐다. 임시 등록은 삭제했다. 실기기 클립보드 동작은 미확인이다.
- [Android 1.0.2 (5)](../dist/android-5/Munjangsai-1.0.2-5.aab) SHA-256은 b4bfebf296dbf1b8aa7d15d52c9bae88fbd53634bd4ab4bb34fd29a4e6603fa0이다. Google Play 기존 국가 100% 출시를 제출하고 검토 중인 변경사항에서 확인했다. 관리형 게시는 꺼져 있다.
- [iOS 1.0.2 (7)](../dist/testflight/build-7/app.ipa) SHA-256은 7d5510de958ae6ad04414aae842f74cfcd9851e28c2768bfc7eab05885849894이다. TestFlight 기존 내부 그룹에서 IN_BETA_TESTING을 확인했다. App Store 제출 ID는 24deaaa1-5ad3-4721-9d61-947bb1b0df30이며 빌드 7, WAITING_FOR_REVIEW, AFTER_APPROVAL을 확인했다. 두 스토어 모두 최종 공개 전이다.
