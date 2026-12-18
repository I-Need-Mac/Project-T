# 문장사이 · Project T

| 경로 | 작업 내용 |
| --- | --- |
| [mobile/](mobile/) | Expo 앱, 모바일용 이미지와 스토리 데이터. 이미지 교체와 빌드는 [모바일 작업 안내](mobile/README.md)를 참고합니다. |
| [website/](website/) | 소개 사이트, 웹 미리보기, 상점과 운영실. [웹 배포 안내](website/README.md)를 참고합니다. |
| [supabase/](supabase/) | 작품 카탈로그, 스토리지 및 다운로드 권한 설정과 Edge Functions |
| [Project-T/](Project-T/) | Unity 프로젝트. 원본 리소스는 `Assets/Resources/`, 패키지와 프로젝트 설정은 `Packages/`, `ProjectSettings/`에 있습니다. |
| [manuscript/](manuscript/) · [localization/](localization/) | RYTA·the LAB 원고, 삽화 배치표, 작품별 번역과 검수 경로 |
| [artwork/](artwork/) | 작품·앱·웹 이미지 원본. 교체 후 `python3 artwork/sync.py`로 사용 경로를 갱신합니다. |
| [LastSignal-v4/](LastSignal-v4/) | 두 번 울린 종의 현재 원본(`LastSignal/`), 제작 스크립트(`production/`), 검증한 배포 팩(`dist/`) |
| [story-kit/](story-kit/) · [promo/](promo/) | 새 작품 템플릿과 홍보물 제작 도구 |
| [docs/](docs/) · [releases/](releases/) | 디자인·삽화 검수 자료와 배포 ZIP |

Unity는 `Project-T/`를 프로젝트로 엽니다. 에디터 버전은 [ProjectVersion.txt](Project-T/ProjectSettings/ProjectVersion.txt)에 있습니다. Unity 캐시와 로컬 출력은 각 작업 환경에서 생성됩니다. 이전 LastSignal 판과 검수 초안은 Git 이력에서 확인할 수 있습니다.
