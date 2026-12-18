const consentForm = document.querySelector('#support-consent');
const statusMessage = document.querySelector('#compose-status');

consentForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const subject = '문장사이 고객지원 문의';
  const body = [
    '작품 및 기기:',
    '문의 내용:',
    '',
    '문의 처리를 위한 개인정보 수집·이용에 동의합니다. (2026-12-14 시행 안내)',
  ].join('\r\n');
  statusMessage.hidden = false;
  window.location.href = 'mailto:will@jqklabs.com?subject=' + encodeURIComponent(subject)
    + '&body=' + encodeURIComponent(body);
});
