"""Build RYTA CSVs = pre-expansion tables + manuscript/RYTA/*.md (new scenes, endings, patches).

Manuscript syntax
  ## 2000 | img=file.png | +Item_x 1 | -Item_y 1     scene header (body lines, then choices)
  - text [hidden|dim ITEM OP VAL] {c1 ITEM OP VAL} {c2 ITEM OP VAL} -> fail ; c1 ; c2 ; and
      result = space separated targets, each `2001`, `E1705`, optionally `:weight`
  ## E1705 | good|bad | title                          ending (body = description)
  @link Choice_Story_08831 -> 2000                      redirect an existing simple choice
  @add 1016 - text [...] -> ...                          append a choice to an existing scene
  @load 1670 +Item_ally 1                               add an item change to an existing scene
  ## 0000 | revise                                     replace body and labels (- 1 text) only
"""
import csv, io, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TBL = 'Project-T/Assets/Resources/Table/RYTA'
MS = ROOT / 'manuscript/RYTA'
NAMES = ['Story', 'Story_load', 'Resource', 'Choice', 'Ending', 'Item_Definition']


def head(name):
    raw = subprocess.run(['git', 'show', f'e3a38676:{TBL}/{name}.csv'], capture_output=True, check=True).stdout.decode('utf-8')
    rows = list(csv.reader(io.StringIO(raw)))
    return rows


def esc(s):
    s = s.replace('"', r'\q').replace('“', r'\q').replace('”', r'\q').replace(',', r'\c')
    assert '|' not in s, s
    return s


def body(lines):
    return ' ' + r' \n '.join(esc(l.strip()) for l in lines if l.strip())


tables = {n: head(n) for n in NAMES}
hdr = {n: tables[n][0] for n in NAMES}
rows = {n: {r[0]: r for r in tables[n][3:]} for n in NAMES}
order = {n: [r[0] for r in tables[n][3:]] for n in NAMES}


def put(n, row):
    if row[0] not in rows[n]:
        order[n].append(row[0])
    rows[n][row[0]] = row


def sid(x): return 'Story_' + x


def result_str(spec):
    spec = spec.strip()
    if not spec: return ''
    parts = []
    toks = spec.split()
    for t in toks:
        tgt, _, w = t.partition(':')
        w = w or str(100 // len(toks))
        kind = 'E' if tgt.startswith('E') else 'R'
        parts.append((kind + tgt.lstrip('E'), int(w)))
    tot = sum(w for _, w in parts)
    if tot != 100:
        k, w = parts[-1]; parts[-1] = (k, w + 100 - tot)
    return '_'.join(f'{k}_P{w}' for k, w in parts)


CH = re.compile(r'^-\s*(.*?)\s*->\s*(.*)$')
COND = re.compile(r'\[(hidden|dim)\s+(\S+)\s+(More|Less|Equal)\s+(\S+)\]')
C12 = re.compile(r'\{(c1|c2)\s+(\S+)\s+(More|Less|Equal)\s+(\S+)\}')


def choice_row(story, idx, line):
    m = CH.match(line)
    assert m, line
    text, res = m.groups()
    kind, gate = 'Normal', ('Null', 'Null', '')
    g = COND.search(text)
    if g:
        kind = 'Hidden' if g[1] == 'hidden' else 'Dimmed'
        gate = (g[2], g[3], g[4]); text = COND.sub('', text)
    cs = {'c1': ('Null', 'Null', ''), 'c2': ('Null', 'Null', '')}
    for c in C12.finditer(text):
        cs[c[1]] = (c[2], c[3], c[4])
    text = C12.sub('', text).strip()
    r = [x for x in res.split(';')]
    r += [''] * (4 - len(r))
    fail, c1, c2, both = (result_str(x) for x in r[:4])
    group = 'Choice_' + sid(story)
    return [group + str(idx), group, str(idx), kind, *gate, ' ' + esc(text), *cs['c1'], *cs['c2'], both, c1, c2, fail]


def add_changes(story, changes):
    r = rows['Story_load'][sid(story)]
    for item, val in changes:
        slot = 2 if r[2] == 'Null' else 4
        assert r[slot] == 'Null', (story, 'no free item slot')
        r[slot], r[slot + 1] = item, str(val)


new_scenes = []
for path in sorted(MS.glob('*.md')):
    cur = None
    for raw in path.read_text(encoding='utf-8').splitlines() + ['## END']:
        line = raw.rstrip()
        if line.startswith('<!--') or line.startswith('# '):
            continue
        if line.startswith('## '):
            if cur:
                new_scenes.append(cur)
            if line == '## END':
                cur = None; continue
            parts = [p.strip() for p in line[3:].split('|')]
            cur = dict(id=parts[0], meta=parts[1:], lines=[], choices=[], file=path.name)
            continue
        if line.startswith('@link '):
            cid, tgt = [x.strip() for x in line[6:].split('->')]
            row = rows['Choice'][cid]
            assert row[8] == 'Null' and row[11] == 'Null', cid
            row[17] = result_str(tgt); continue
        if line.startswith('@add '):
            story, rest = line[5:].split(' ', 1)
            group = 'Choice_' + sid(story)
            n = 1 + max(int(k[len(group):]) for k in rows['Choice'] if k.startswith(group) and len(k) == len(group) + 1)
            put('Choice', choice_row(story, n, rest.strip())); continue
        if line.startswith('@load '):
            story, item, val = line[6:].split()
            add_changes(story, [(item.lstrip('+-'), int(val) * (-1 if item[0] == '-' else 1))]); continue
        if cur is None:
            continue
        if line.startswith('- '):
            cur['choices'].append(line)
        elif line.strip():
            cur['lines'].append(line)

revised = set()
for sc in new_scenes:
    i = sc['id']
    if sc['meta'] == ['revise']:
        assert i not in revised and sc['lines'], (i, sc['file'])
        revised.add(i)
        rows['Story'][sid(i)][1] = body(sc['lines'])
        labels = set()
        for line in sc['choices']:
            match = re.fullmatch(r'- ([1-4]) (.+)', line)
            assert match and '->' not in line, (i, line)
            index, label = match.groups()
            assert index not in labels, (i, index)
            labels.add(index)
            rows['Choice']['Choice_' + sid(i) + index][7] = ' ' + esc(label)
        continue
    if i.startswith('E'):
        good, title = sc['meta'][0], sc['meta'][1]
        eid = 'Ending_' + i[1:]
        put('Ending', [eid, esc(title), body(sc['lines']), '1' if good == 'good' else '0', ''])
        continue
    assert i not in [k[6:] for k in order['Story']] or int(i) >= 2000, i
    assert sid(i) not in rows['Story'], ('duplicate', i, sc['file'])
    assert sc['lines'] and sc['choices'], i
    assert len(sc['choices']) <= 4, i
    img, changes = '', []
    for m in sc['meta']:
        if m.startswith('img='): img = m[4:]
        elif m[0] in '+-':
            it, v = m.split(); changes.append((it[1:], int(v) * (-1 if m[0] == '-' else 1)))
    put('Story', [sid(i), body(sc['lines'])])
    put('Story_load', [sid(i), 'Choice_' + sid(i), 'Null', '', 'Null', ''])
    add_changes(i, changes)
    put('Resource', [sid(i), '', '', '', img, ''])
    for n, ch in enumerate(sc['choices'], 1):
        put('Choice', choice_row(i, n, ch))

# The first recording creates a separate tape at 1090. The player keeps the camera.
assert rows['Story_load']['Story_1072'][2:4] == ['Item_cam', '-1']
rows['Story_load']['Story_1072'][2:4] = ['Null', '']
# Show the bag once, when offered. Accepting it already triggers the inventory notice.
rows['Resource']['Story_0360'][4] = ''

# The base revision marks internal repeat masks as visible.
for item in rows['Item_Definition'].values():
    if item[3] == '3':
        item[4] = 'False'

for row in [
    ['Item_inBath', '화장실 문틈', '화장실에 숨어 변조기를 맞췄다.', '0', 'False', ''],
    ['Item_camReady', '화분 뒤의 캠코더', '옷장에서 손을 뻗어 녹화를 시작할 수 있다.', '0', 'False', ''],
    ['Item_wellTape', '우물에 대한 자백', '빨간 모자가 털옷을 가라앉혔다는 말을 녹화했다.', '0', 'False', ''],
    ['Item_bookmark', '관리자의 책갈피', '이야기가 끝나려는 순간 딱 한 번 책장을 붙잡아 준다는 검은 책갈피이다.', '0', 'True', ''],
    ['Item_note', '낡은 수첩', '1번가 1의 문 앞에 남겨져 있던 이전 방문자의 수첩이다.', '0', 'True', ''],
    ['Item_receipt', '외상 장부 한 장', '소품 가게 장부에서 찢어 온 한 장. 빨간 물감과 회색 털옷 값이 \'오로라\' 앞으로 달려 있다.', '0', 'True', ''],
    ['Item_newpaper', '새 목격담', '넷째 날 아침 안내판에 새로 붙은 늑대 목격 종이이다.', '0', 'True', ''],
    ['Item_ally', '2번가 아가씨', '함께 빨간 모자를 무너뜨리기로 한 2번가 아가씨가 곁에 있다.', '0', 'False', ''],
    ['Item_chief', '이장의 약속', '정오에 무슨 일이 생기든 와 보겠다는 로 이장의 약속이다.', '0', 'False', ''],
    ['Item_fur', '젖은 회색 털옷', '빨간 모자 집 우물에서 건져 낸 늑대 흉내용 털옷이다.', '0', 'True', ''],
    ['Item_proof', '증거', '사람들 앞에 내놓은 증거의 수이다.', '1', 'False', ''],
    ['Item_hood', '빨간 모자', '빨간 모자가 스스로 벗어 건넨 밝은 빨간 모자이다.', '0', 'True', ''],
]:
    put('Item_Definition', [esc(c) if k in (1, 2) else c for k, c in enumerate(row)])

# Preserve the pack's illustrations and currency label across rebuilds.
with (ROOT / TBL / 'Item_Definition.csv').open(encoding='utf-8-sig', newline='') as f:
    for item in csv.DictReader(f):
        row = rows['Item_Definition'].get(item['Item_ID'])
        if row:
            row[5] = item['Image_Path']
            if row[3] == '2':
                row[1] = item['Item_name']

# Keep scene effects assigned in the current resource table across manuscript rebuilds.
with (ROOT / TBL / 'Resource.csv').open(encoding='utf-8-sig', newline='') as f:
    for resource in csv.DictReader(f):
        key = resource['Resourses_ID']
        if key in rows['Resource']:
            rows['Resource'][key][1:4] = [resource['BGM'], resource['Voice'], resource['SFX']]

for scene in ['2734', '2767']:
    rows['Resource'][sid(scene)][1] = 'bgm_ryta_08'

# Additional illustrations in scenes imported from the base manuscript.
for scene, number in [('1563', 48), ('1268', 49), ('1181', 56)]:
    rows['Resource'][sid(scene)][4] = f'story_Image_RYTA_{number}.png'

# integrity
stories = set(rows['Story'])
for cid, r in rows['Choice'].items():
    group = r[1]
    assert group[len('Choice_'):] in stories, cid
    for res in r[14:18]:
        for k, n in re.findall(r'([RE])(\d+)_P\d+', res):
            tgt = ('Story_' if k == 'R' else 'Ending_') + n
            assert tgt in rows['Story' if k == 'R' else 'Ending'], (cid, tgt)
for s in stories:
    group = 'Choice_' + s
    ch = [r for k, r in rows['Choice'].items() if r[1] == group]
    if ch and all(r[3] != 'Normal' for r in ch) and int(s[6:]) >= 2000:
        print('WARN all-gated choices', s)

for n in NAMES:
    out = io.StringIO()
    w = csv.writer(out, lineterminator='\n', quoting=csv.QUOTE_MINIMAL)
    w.writerows(tables[n][:3] + [rows[n][k] for k in order[n]])
    text = out.getvalue().rstrip('\n')
    assert '"' not in text, (n, [l for l in text.splitlines() if '"' in l][:2])
    (ROOT / TBL / (n + '.csv')).write_text(text, encoding='utf-8')
print('scenes', len(rows['Story']), 'choices', len(rows['Choice']), 'endings', len(rows['Ending']))
subprocess.run([sys.executable, '-B', '-c', "import sys; sys.path.insert(0,'mobile/scripts'); import import_stories as m; m.export_book('RYTA')"], check=True)
