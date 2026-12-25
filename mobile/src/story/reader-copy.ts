import type { Book, Choice, Run } from './engine';
import type { StoryLanguage } from './locale';

const ko = {
  menu: '스토리 메뉴', close: '닫기', notes: '메모', settings: '설정', bag: '소지품', detail: '상세보기', endings: '발견한 결말',
  newEnding: '새로운 결말 발견', repeatEnding: '이미 발견한 결말', collection: '결말 수집',
  chosen: '이미 선택함', locked: '조건 미충족',
  checkpointLink: '체크포인트로', rewind: '체크포인트로 돌아가기', rewindQuestion: '체크포인트로 돌아갈까요?',
  rewindInfo: '선택 직전의 소지품과 재화로 돌아가요. 이후 진행은 초기화되지만 발견한 결말은 서재에 남아요.',
  noCheckpoint: '저장된 체크포인트가 없어요.', saved: '체크포인트 저장 완료',
  noteHint: '문장을 길게 눌러 인용하세요.', settingsHint: '화면 · 읽기 · 사운드',
  cancel: '취소', goBack: '돌아가기', startOver: '처음부터 다시 읽기', restart: '처음부터 읽을까요?',
  restartInfo: '현재 진행과 체크포인트가 초기화돼요.', retained: '발견한 결말은 서재에 남아요.', reread: '처음부터 시작',
  toLibrary: '서재로', backLibrary: '서재로 돌아가기', backStore: '상점으로 돌아가기', preview: '미리보기', latest: '제일 최근으로',
  excerptEnd: '발췌 미리보기는 여기까지예요. 구매하면 본편의 첫 장면부터 시작합니다.',
  previewEnd: '무료 미리보기는 여기까지예요. 지금까지의 선택은 저장됩니다.',
  purchase: (title: string, excerpt: boolean) => title + (excerpt ? ' 구매하고 처음부터 읽기' : ' 구매하고 이어 읽기'),
  fullTitle: (title: string) => title + ' 본편',
  emptyEndings: '아직 발견한 결말이 없습니다.', collapse: '접기', revisit: '다시 보기',
  balance: (currency: string) => '보유 ' + currency, emptyBag: '아직 얻은 소지품이 없습니다.', inspect: '살펴보기',
  inspectItem: (name: string) => name + ' 살펴보기', detailsFor: (name: string) => name + ' 상세보기',
  illustration: '장면 삽화', closeDetails: '상세 닫기', enlarge: '크게 보기', enlargeImage: (name: string) => name + ' 크게 보기',
  pause: '일시정지', play: '재생', enableSound: '설정에서 효과음을 켜 주세요', closeImage: '확대 이미지 닫기', tapClose: '탭하여 닫기',
  downloadError: '다운로드를 완료하지 못했어요. 연결과 저장 공간을 확인해 주세요.', downloading: '스토리를 내려받고 있어요…',
  downloadingPreview: '미리 보기 다운로드 중…', downloadingFull: '본편 다운로드 중…',
  partialDownload: '일부 자료를 받지 못했어요.\n계속 읽을 수 있어요.', retryMedia: '자료 다시 받기',
  retry: '다시 다운로드', opening: '책을 여는 중…',
};

const en: typeof ko = {
  menu: 'Story menu', close: 'Close', notes: 'Notes', settings: 'Settings', bag: 'Inventory', detail: 'Details', endings: 'Endings',
  newEnding: 'New ending discovered', repeatEnding: 'Previously discovered', collection: 'Endings found',
  chosen: 'Already chosen', locked: 'Requirements not met',
  checkpointLink: 'Last checkpoint', rewind: 'Back to checkpoint', rewindQuestion: 'Return to this checkpoint?',
  rewindInfo: 'Your items and balance will reset to what you had before this choice. Later progress will be lost. All discovered endings will stay in your library.',
  noCheckpoint: 'No checkpoint saved yet.', saved: 'Checkpoint saved',
  noteHint: 'Long-press text to quote it.', settingsHint: 'Display · Reading · Sound',
  cancel: 'Cancel', goBack: 'Go back', startOver: 'Start over', restart: 'Start over?',
  restartInfo: 'Your progress and checkpoint will reset.', retained: 'Your endings stay in your library.', reread: 'Start over',
  toLibrary: 'Library', backLibrary: 'Back to library', backStore: 'Back to store', preview: 'Preview', latest: 'Jump to current scene',
  excerptEnd: 'That’s the end of this excerpt. Buy the full story to start at the beginning.',
  previewEnd: 'You’ve reached the end of the free preview. Your choices will be saved.',
  purchase: (title, excerpt) => 'Buy ' + title + (excerpt ? ' and start reading' : ' and keep reading'),
  fullTitle: title => title + ' · Full story',
  emptyEndings: 'You haven’t found any endings yet.', collapse: 'Hide', revisit: 'Read again',
  balance: currency => currency + ' balance', emptyBag: 'You haven’t picked up any items yet.', inspect: 'Examine',
  inspectItem: name => 'Examine ' + name, detailsFor: name => 'Details for ' + name,
  illustration: 'Scene illustration', closeDetails: 'Close item details', enlarge: 'Enlarge', enlargeImage: name => 'Enlarge ' + name,
  pause: 'Pause', play: 'Play', enableSound: 'Turn on sound effects in Settings', closeImage: 'Close enlarged image', tapClose: 'Tap to close',
  downloadError: 'Download failed. Check your connection and available storage.', downloading: 'Downloading story…',
  downloadingPreview: 'Downloading preview…', downloadingFull: 'Downloading full story…',
  partialDownload: 'Some media didn’t download.\nYou can keep reading.', retryMedia: 'Retry media download',
  retry: 'Try downloading again', opening: 'Opening book…',
};

const ja: typeof ko = {
  menu: 'ストーリーメニュー', close: '閉じる', notes: 'メモ', settings: '設定', bag: '持ち物', detail: '詳細', endings: '見つけた結末',
  newEnding: '新しい結末を発見', repeatEnding: '発見済みの結末', collection: '発見した結末',
  chosen: '選択済み', locked: '条件未達成',
  checkpointLink: 'チェックポイントへ', rewind: 'チェックポイントに戻る', rewindQuestion: 'ここに戻りますか？',
  rewindInfo: '持ち物と所持金は選択直前の状態に戻ります。それ以降の進行状況は失われますが、見つけた結末は本棚に残ります。',
  noCheckpoint: 'まだ保存されていません。', saved: 'チェックポイントを保存しました',
  noteHint: '文章を長押しして引用', settingsHint: '画面・読書・サウンド',
  cancel: 'キャンセル', goBack: '戻る', startOver: '最初から読み直す', restart: '最初から読みますか？',
  restartInfo: '進行状況とチェックポイントが\nリセットされます。', retained: '見つけた結末は本棚に残ります。', reread: '最初から始める',
  toLibrary: '本棚へ', backLibrary: '本棚に戻る', backStore: 'ストアに戻る', preview: '試し読み', latest: '今の場面に戻る',
  excerptEnd: '抜粋はここまでです。本編を購入すると、物語の最初から読めます。',
  previewEnd: '無料の試し読みはここまでです。これまでの選択は保存されます。',
  purchase: (title, excerpt) => '『' + title + '』を購入して' + (excerpt ? '最初から読む' : '続きを読む'),
  fullTitle: title => '『' + title + '』本編',
  emptyEndings: 'まだ結末を見つけていません。', collapse: '閉じる', revisit: '読み返す',
  balance: currency => '所持' + currency, emptyBag: 'まだ持ち物はありません。', inspect: '調べる',
  inspectItem: name => name + 'を調べる', detailsFor: name => name + 'の詳細',
  illustration: '挿絵', closeDetails: '詳細を閉じる', enlarge: '拡大する', enlargeImage: name => name + 'を拡大する',
  pause: '一時停止', play: '再生', enableSound: '設定で効果音をオンにしてください', closeImage: '拡大画像を閉じる', tapClose: 'タップして閉じる',
  downloadError: 'ダウンロードできませんでした。通信環境と空き容量をご確認ください。', downloading: '物語をダウンロードしています…',
  downloadingPreview: '試し読みをダウンロード中…', downloadingFull: '本編をダウンロード中…',
  partialDownload: '一部の素材を取得できませんでした。\nこのまま読めます。', retryMedia: '素材を再取得',
  retry: 'もう一度ダウンロード', opening: '本を開いています…',
};

export const readerCopy: Record<StoryLanguage, typeof ko> = { ko, en, ja };

export function describeChanges(language: StoryLanguage, changes?: { name: string; delta: number }[]) {
  return changes?.map(({ name, delta }) => {
    const amount = Math.abs(delta).toLocaleString(language);
    if (language === 'en') return (delta < 0 ? 'Used ' : 'Gained ') + name + ' × ' + amount;
    if (language === 'ja') return name + 'を' + amount + (delta < 0 ? '消費' : '入手');
    return name + ' ' + amount + (delta < 0 ? ' 소모' : ' 획득');
  }).join(language === 'ja' ? '、' : ', ');
}

export function lockedChoiceReason(language: StoryLanguage, book: Book, run: Run, choice: Choice) {
  const copy = readerCopy[language];
  if (!choice.gate || choice.secret) return copy.locked;
  const [id, op, raw] = choice.gate;
  const item = book.items[id];
  if (item.kind === 3 && ['1', '10', '100', '1000'].includes(raw)) return copy.chosen;
  if (item.kind !== 2 && !item.visible) {
    // The same one-time question can have different choice IDs across scenes.
    const chosen = run.history.some(entry => {
      const gate = book.scenes[entry.node]?.choices.find(c => c.id === entry.choice)?.gate;
      return gate && gate[0] === id && gate[1] === op && gate[2] === raw;
    });
    return chosen ? copy.chosen : copy.locked;
  }
  if (!item.name.trim() || item.kind === 3) return copy.locked;
  const threshold = Number(raw);
  const amount = run.inventory[id] ?? 0;
  const minimum = op === 'More' ? Math.floor(threshold) + 1 : threshold;
  if (op !== 'Less' && amount < minimum) {
    const needed = item.name + (item.kind === 0 && minimum === 1 ? '' : ' × ' + (minimum - amount).toLocaleString(language));
    return language === 'ko' ? needed + ' 필요' : language === 'ja' ? needed + ' が必要' : 'Need ' + needed;
  }
  return item.name + (op === 'Less' ? ' < ' : ' = ') + threshold.toLocaleString(language);
}
