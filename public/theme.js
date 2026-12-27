// Runs before first paint so the page never flashes the wrong theme.
const root = document.documentElement
root.classList.add('js')
try { const t = localStorage.getItem('fossick:theme'); if (t === 'light' || t === 'dark') root.dataset.theme = t } catch {}
