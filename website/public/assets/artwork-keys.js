export function mount(getToken) {
  const get = id => document.getElementById(id);
  const actor = get('artworkActor'), status = get('artworkKeyStatus'), form = get('artworkKeyForm');
  const issued = get('artworkKeyIssued'), secret = get('artworkPrivateKey'), publicKey = get('artworkPublicKey');
  let active = false, working = false;

  function clear() {
    secret.value = publicKey.value = '';
    get('artworkSecretName').textContent = '';
    issued.hidden = true;
  }

  function display(keys) {
    const table = document.createElement('table');
    const addRow = (values, cellType = 'td') => {
      const row = table.insertRow();
      values.forEach(value => {
        const cell = document.createElement(cellType);
        cell.textContent = value;
        row.append(cell);
      });
      return row;
    };
    addRow(['작성자','GitHub ID','발급일','상태'], 'th');
    for (const key of keys) {
      const row = addRow([key.label, key.actor, new Date(key.issued).toLocaleString('ko-KR'), key.revoked ? '폐기됨' : '사용 중']);
      if (key.revoked) continue;
      const revoke = document.createElement('button');
      revoke.type = 'button';
      revoke.textContent = '폐기';
      revoke.onclick = () => {
        if (confirm(`${key.label}의 이미지 발행 키를 폐기할까요?`)) request({ action: 'revoke', id: key.id });
      };
      row.cells[3].append(' ', revoke);
    }
    const empty = document.createElement('p');
    empty.textContent = '발급된 키가 없습니다.';
    get('artworkKeyList').replaceChildren(keys.length ? table : empty);
  }

  async function request(body) {
    if (working) return;
    working = true;
    try {
      const options = { headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json' }, cache: 'no-store' };
      if (body) Object.assign(options, { method: 'POST', body: JSON.stringify(body) });
      const response = await fetch('/api/artwork-keys', options);
      if (!response.ok) throw Error(String(response.status));
      const data = await response.json();
      if (!active) return;
      if (data.actors) {
        actor.replaceChildren(...data.actors.map(id => new Option(id, id)));
        form.querySelector('button').disabled = !data.actors.length;
      }
      display(data.keys);
      if (data.issued) {
        secret.value = data.issued.credential;
        publicKey.value = data.issued.publicKey;
        get('artworkSecretName').textContent = `ARTWORK_KEY_${data.issued.actor}`;
        issued.hidden = false;
      }
      status.textContent = body?.action === 'revoke' ? '키를 폐기했습니다.' : '';
    } catch {
      if (active) status.textContent = '키를 처리하지 못했습니다. 관리자 권한과 서버 설정을 확인해 주세요.';
    } finally { working = false; }
  }

  form.onsubmit = event => {
    event.preventDefault();
    if (working || !actor.value || !confirm('이 계정에 이미 발급된 키는 즉시 폐기됩니다. 새 키를 발급할까요?')) return;
    clear();
    request({ action: 'issue', actor: actor.value, label: get('artworkLabel').value.trim() });
  };
  get('artworkKeyClear').onclick = clear;
  get('artworkKeyCopy').onclick = async () => {
    if (!secret.value) return;
    try { await navigator.clipboard.writeText(secret.value); status.textContent = '개인키를 복사했습니다.'; }
    catch { secret.select(); status.textContent = '개인키를 선택했습니다. 직접 복사해 주세요.'; }
  };
  return {
    open() { active = true; request(); },
    close() { active = false; clear(); },
  };
}
