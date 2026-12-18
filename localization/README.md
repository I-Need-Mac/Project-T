# 문장사이 다국어판 검수

한국어 원작은 RYTA 8판, the LAB 10판, 두 번 울린 종 9판이다. 각 폴더의 source.json에 원고 버전과 SHA-256을 기록했다. 한국어 원고나 패키지가 바뀌면 해시만 교체하지 말고 달라진 장면과 분기부터 대조한다.

- guide.md에 인물별 말투와 반복 단서의 표기를 정리했다. 일본어는 ja, 영어는 en이다.
- scenes.json에는 장면별 본문과 선택지, 반응, 알림을 담았다. 【IMG】는 문장 뒤에, 【SFX】와 【CUE】는 해당 대목 앞에 놓는다. 빌드 시 실제 본문의 위치로 바뀐다.
- extras.json에는 작품 소개, 결말, 소지품, 음원명과 일부 삽화의 번역 자막을 담았다. 삽화와 음원은 원본을 공유한다.
- routes.json은 결말별 검증 경로다. 각 항목은 장면 번호와 0부터 세는 선택지 순번이다.

## 로컬 빌드

mobile 폴더에서 실행한다.

```sh
npm run packs:localized
node --experimental-strip-types scripts/verify-locales.mjs
node --experimental-strip-types scripts/review-locales.mjs
```

dist/multilingual/public에는 무료 미리보기와 카탈로그만 둔다. private에는 유료 전문과 오프라인 대조용 reader.html이 들어 있다. 검수 파일과 전체 압축본을 공개 경로에 두지 않는다. 리더에서 장면을 직접 바꾸면 빈 소지품으로 시작한다. 실제 조건은 처음부터 따라가거나 검증 경로로 확인한다.

## DB와 배포 범위

Supabase의 story_editor.editions는 검수용 비공개 스냅샷이다. 작품·원본 버전·언어로 구분하며 listing, preview, payload에 각 언어의 독립본을 보관한다. mobile/scripts/edition-sql.mjs에 작품 ID와 언어를 전달하면 기존 행을 덮어쓰지 않는 SQL이 출력된다. 이미 저장한 판을 수정할 때는 별도 변경 검토가 필요하다.

서재의 설정 → 화면 → 언어에서 앱 언어를 선택한다. 번역이 없는 작품은 한국어로 표시되며 다국어 카탈로그와 팩이 설치되면 선택한 언어로 표시된다. 기존 구매 ID를 유지한다. store 하위 문구는 다국어판 출시용 초안이다. 출시 전 원어민 교정과 실제 기기에서 처음 설치, 구매 복원, 언어 전환, 인용·메모, 오프라인 재실행을 확인한다. 기존 스토어 등록 자료와 운영 카탈로그는 별도로 유지한다.
