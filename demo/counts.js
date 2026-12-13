const { document, setInterval, fetch } = globalThis;
const code = document.querySelector('.counts').dataset.code;
async function refresh() {
  if (document.hidden) return;
  try {
    const response = await fetch('/api/challenge?op=invite&code=' + encodeURIComponent(code), {
      cache: 'no-store',
    });
    if (!response.ok) return;
    const data = await response.json();
    const show = data.attempts >= Number(document.querySelector('.counts').dataset.threshold);
    document.getElementById('first').hidden = show || data.wins > 0;
    document.getElementById('more').hidden = show || data.wins === 0;
    document.getElementById('totals').hidden = !show;
    for (const key of ['attempts', 'wins'])
      document.getElementById(key).textContent = show ? String(data[key]) : '';
  } catch {
    /* Keep the last verified counts while offline. */
  }
}
setInterval(refresh, 15000);
document.addEventListener('visibilitychange', refresh);
