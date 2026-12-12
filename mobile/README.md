# Project T

RYTA와 the LAB을 읽는 오프라인 분기형 스토리 앱입니다. Expo와 React Native를 사용합니다.

## 실행

Node.js 22.13 이상을 사용하는 환경에서 이 디렉터리를 열고 실행합니다.

```sh
npm ci
npm start
```

Expo Go에서 QR 코드를 열거나, Metro 터미널에서 `i` 또는 `a`를 눌러 시뮬레이터를 실행합니다. 서재에서 표지를 누르면 시작합니다. 선택할 때마다 해당 작품의 진행과 소지품이 기기에 저장됩니다. 본문을 위로 스크롤하면 앞 장면과 고른 선택지를 다시 읽을 수 있습니다. 발견한 결말은 읽기 설정에서 확인합니다.

## 원고 수정

원본 CSV는 `../Project-T/Assets/Resources/Table/{RYTA,theLAB}`에 있습니다. 본문, 선택 조건, 결과 확률, 아이템 변화, 엔딩을 수정한 뒤 아래 명령으로 모바일 데이터와 삽화를 갱신합니다. 변환에는 Python 3과 Pillow가 필요합니다. 앱 실행에는 Python이나 Unity가 필요하지 않습니다.

```sh
python3 scripts/import_stories.py
python3 ../tests/test_story_tables.py
npm test
npm run typecheck
npm run lint
```

확장판은 RYTA의 오로라·로도드 숲·분수대 경로와 the LAB의 연구소 후반부를 포함하며 작품마다 결말이 24개입니다. 확장 장면을 고칠 때는 저장소 루트의 `manuscript/RYTA` 또는 `manuscript/theLAB`에서 해당 장을 수정하세요. 저장소 루트에서 해당 작품의 `python3 manuscript/RYTA/compile.py` 또는 `python3 manuscript/theLAB/compile.py`를 실행한 뒤 위의 모바일 변환과 검사를 진행합니다. RYTA 컴파일러는 Git 커밋 `e3a38676`의 표에서 시작하므로 RYTA CSV에만 직접 쓴 변경은 재생성할 때 사라집니다.

[the LAB 원고](https://docs.google.com/spreadsheets/d/1j0eUjWVQxvgzUx2DrZRvJ8K4_h9K3V77tQY7sK3OEuo/edit)

## 새 작품 추가

기본 분기형 작품은 `stories/`에 JSON 파일 하나를 추가하고 `npm run stories`를 실행하면 서재에 등록됩니다. 파일 이름이 저장 슬롯 ID이므로 배포 후에는 그대로 유지하세요. 다음 예시는 `stories/Letter.json`으로 저장해 플레이할 수 있습니다.

```json
{
  "name": "편지",
  "description": "우편함에 이름 없는 봉투가 도착했다.",
  "scenes": {
    "Story_0000": {
      "text": "봉투를 뒤집자 낯익은 필체가 보였다.",
      "choices": [
        { "id": "open", "text": "편지를 펼친다.", "to": "opened" },
        { "id": "leave", "text": "우편함에 돌려놓는다.", "to": "returned" }
      ]
    }
  },
  "endings": {
    "opened": { "title": "답장", "text": "오래 기다렸다는 한 줄이 적혀 있었다." },
    "returned": { "title": "다음 날", "text": "다음 날 아침, 봉투는 사라졌다." }
  }
}
```

`to`에는 다음 장면 또는 결말의 ID를 적습니다. 선택지 ID는 같은 장면 안에서 고유해야 합니다. 본문의 줄바꿈은 `\n`으로 입력합니다. 표지를 생략하면 제목 표지를 사용합니다. 기존 두 작품의 아이템·조건·확률 분기는 위의 CSV 변환 방식을 사용합니다. 원고와 생성된 파일을 함께 저장한 뒤 앱을 다시 빌드하면 기기에도 반영됩니다.
