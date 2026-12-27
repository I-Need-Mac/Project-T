import type { Book, Run } from './engine.ts';

// Keep the journal tied to this run. A collected ending is not evidence.
export function signalTimeline(book: Book, run: Run, language = 'ko', includeCurrent = false) {
  const lang = language === 'ja' ? 2 : language === 'en' ? 1 : 0;
  const seen = new Set(run.history.map(x => x.node));
  if (includeCurrent) seen.add(run.node);
  const has = (n: number) => seen.has('Story_' + String(n).padStart(4, '0'));
  const entries: { time: string; text: string }[] = [];
  function add(when: boolean, time: string, ...labels: string[]) {
    if (when) entries.push({ time, text: labels[lang] });
  }
  const file = (n: number) => !!run.inventory['file' + n];
  add(file(11), '1982', '자료실 옛 바깥문을 막고 문짝을 선반으로 썼다.', 'Archive door sealed and reused as a shelf.', '資料室の外扉を閉鎖し棚に転用。');
  add(file(9), '1984', '한가위 문안 녹음 8번 · 서분옥', 'Chuseok greeting no. 8 · Seo Bun-ok', '秋夕の挨拶録音、第8番・ソ・ブノク');
  add(file(9), '1985', '택시의 재생 기계 교체', 'The tape player in the taxi was replaced.', 'タクシーの再生機交換');
  add(file(9), '1986.04', '선우진의 초판 발매', 'Woo-jin’s first pressing', 'ウジンの初版発売');
  add(file(6), '1989', '돌잔치 한 번, 녹음 네 개', 'Four recordings of the same first birthday party', '一歳の誕生祝いを四か所で録音');
  add(file(7), '1991', '병원의 전화와 옥상 집음기 · 이의 신청', 'Dispute over the hospital call and roof mic', '病院の電話と屋上マイクの異議申立て');
  add(file(3), '1995.11.08', '해원호 장비 대여 기록', 'Equipment loan to the Hae-won-ho', 'ヘウォン号の機材貸出');
  add(has(1), '19:55', '자료실 · 피아노와 채록 카드', 'Archive room · piano and field recording card', '資料室・ピアノと採録票');
  add(has(2), '20:00', '부두와 전화국이 시보에 맞춰 시계를 확인했다.', 'The pier and the telephone exchange checked their clocks against the time signal.', '埠頭と交換局で時計を確認。');
  add(has(40), '20:12', '리허설 A · 종 두 번 뒤 동전 소리', 'Rehearsal A · two bells, then a coin', '練習A・鐘二回の後に硬貨の音');
  add(has(14) || has(40), '20:25', '부두 종 철거', 'Pier bell removed', '埠頭の鐘を撤去');
  add(has(14), '20:35–48', '해원 · 선장과 매표원이 부두에서 확인', 'Hae-won at pier · captain and clerk', 'ヘウォン・船長と窓口係が埠頭で確認');
  add(has(16), '20:38–46', '도식 · 공개홀 촬영 원본', 'Do-sik · original hall footage', 'ドシク・ホールの映像原本');
  add(has(19), '20:39–45', '미숙 · 교환원 옆에서 철물점과 통화', 'Mi-suk · hardware shop call at exchange', 'ミスク・交換手の隣で金物店と通話');
  add(has(2), '20:40', '릴을 상자에 넣고 쪽지를 엎어 둔 뒤 전화로 자리를 비웠다.', 'I put the reel in the box, left the note face down and went to answer the phone.', 'リールをしまい、メモを伏せ電話へ。');
  add(has(2005), '20:40', '식당 계산대 · 국수 둘과 밥, 사이다 결제. 방송국에 온 국수는 네 그릇.', 'Till · two noodles, rice and soda paid. Four noodle bowls delivered to the station.', '会計は麺二つとご飯とサイダー。局への配達は麺四つ。');
  add(has(2014), '20:40', '식당 손님이 기록관 전화를 기다리기 시작했다. 통화한 시각은 아니다.', 'The customer began waiting for a call from the archives. They hadn’t spoken yet.', '食堂の客が電話を待ち始めた時刻。まだ通話前。');
  add(has(22), '20:40–44', '순서표에는 생방송, 기계 기록에는 보조 데크 작동', 'Schedule says live. Log shows auxiliary deck running.', '予定は生放送、記録は補助デッキ作動。');
  add(has(51), '20:40–44', '우진이 입실을 인정했다. 정확한 시각은 모른다.', 'Woo-jin admits entering. Exact time unknown.', 'ウジンが入室を認める。正確な時刻は不明。');
  add(has(3), '20:41', '벽 스피커 · 작은 두 번째 종과 동전 소리', 'Wall speaker · quieter second bell and a coin', '壁のスピーカー・小さな二度目の鐘と硬貨');
  add(has(205) || file(2), '20:42', '짐표 · 창고가 받은 시각', 'Freight tag · warehouse receipt', '荷札・倉庫の受領時刻');
  add(has(3), '20:43', '등을 댄 벽에서 느낀 진동', 'Felt vibration through the wall', '背中に壁の振動');
  add(has(4), '20:44', '신청곡 변경에 응답. 자료실에서 빈 상자를 발견했다.', 'The change of song was acknowledged. I found the box empty in the archive room.', '曲の変更に応答。空箱を発見。');
  add(has(5), '20:56', '숙직실에 네 사람이 모였다.', 'Four gathered in the duty room.', '宿直室に四人が集合。');
  add(has(6), '21:00', '폐국 특집 시작 예정', 'Farewell special scheduled', '閉局特番の予定');
  add(has(2303), '23:03', '대합실 광고 편성표 확인', 'Checked when the ad was due to play in the waiting room.', '待合室の広告予定を確認');
  add(has(2314), '23:10', '대합실에서 광고가 나오지 않았다.', 'The ad didn’t play over the waiting room speakers.', '待合室で広告は流れなかった。');
  add(has(6), '23:27', '특집 종료 예정', 'Scheduled end of special', '特番終了予定');
  add(has(6), '23:30', '폐국과 짐 반출 예정', 'Station due to close and cargo to be moved out', '閉局・搬出予定');
  const plates = new Map<string, string>();
  for (const node of seen) {
    const scene = book.scenes[node];
    if (scene?.imageCaption && scene.image) plates.set(scene.image, scene.imageCaption);
  }
  const status = [3,5,7,9].map((i,j) => (j+1) + '　' + (+file(i) + +file(i+1)) + '/2').join('　·　');
  return {
    title: ['타임라인','Timeline','タイムライン'][lang],
    status: ['상자별 기록철','Folders per box','箱ごとの資料'][lang] + '\n' + status,
    empty: ['시각을 확인하면 여기에 기록됩니다.','Confirmed times will appear here.','確認した時刻がここに残ります。'][lang],
    entries, plates: Array.from(plates, ([image, caption]) => ({ image, caption }))
  };
}
