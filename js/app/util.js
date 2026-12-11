/* Tiny DOM and text helpers */
// start-up jobs that need every file loaded first; js/app/main.js runs them in order
const BOOT = [];
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const nb = n => Number.isFinite(+n) && n !== '' && n != null ? `<button type="button" class="nb" data-num="${+n}">${+n}</button>` : esc(n);
