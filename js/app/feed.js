/* ---------- feed: X accounts that post decodes, shown with X's own embedded timelines ----------
   The list is kept in this browser (localStorage). X's widget script loads only when the Feed page opens. */
const FEED_KEY = 'gp-feed';
function feedList() { try { const a = JSON.parse(localStorage.getItem(FEED_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function feedSave(a) { try { localStorage.setItem(FEED_KEY, JSON.stringify(a)); } catch (e) {} }
let feedSel = 'all', feedJs = null;
function feedWidgets() {
  if (window.twttr?.widgets) return Promise.resolve(window.twttr);
  if (!feedJs) feedJs = new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.charset = 'utf-8'; s.onload = () => (window.twttr?.ready ? twttr.ready(ok) : ok(window.twttr)); s.onerror = () => { feedJs = null; bad(); }; document.head.appendChild(s); });
  return feedJs;
}
function renderFeed() {
  const list = feedList(), el = $('feedBody'); if (!el) return;
  if (feedSel !== 'all' && !list.includes(feedSel)) feedSel = 'all';
  const shown = feedSel === 'all' ? list : [feedSel], dark = document.documentElement.dataset.theme !== 'light';
  el.innerHTML = `<div class="card feed-top"><form class="feed-add" data-feed-add><label class="fld"><span>Add an X account</span><div class="feed-in"><b>@</b><input name="h" placeholder="handle" maxlength="16" autocomplete="off" spellcheck="false"></div></label><button type="submit">Add</button></form>
    ${list.length ? `<div class="feed-acc" role="group" aria-label="Accounts"><button type="button" data-feed-sel="all" class="${feedSel === 'all' ? 'on' : ''}">All (${list.length})</button>${list.map(h => `<span class="feed-chip${feedSel === h ? ' on' : ''}"><button type="button" data-feed-sel="${esc(h)}">@${esc(h)}</button><button type="button" class="feed-x" data-feed-del="${esc(h)}" aria-label="Remove @${esc(h)}">×</button></span>`).join('')}</div>` : ''}
    <p class="small muted">Posts come straight from X. If a timeline stays empty, X wants you logged in to X in this browser.</p></div>
    ${list.length ? `<div class="feed-grid">${shown.map(h => `<article class="card feed-card" data-feed-h="${esc(h)}"><header><b>@${esc(h)}</b><a href="https://x.com/${encodeURIComponent(h)}" target="_blank" rel="noopener">Open on X ↗</a></header>
      <div class="feed-tl"><a class="twitter-timeline" data-theme="${dark ? 'dark' : 'light'}" data-height="${feedSel === 'all' ? 620 : 900}" data-dnt="true" data-chrome="noheader nofooter noborders transparent" href="https://twitter.com/${encodeURIComponent(h)}">Loading posts by @${esc(h)}…</a></div>
      <p class="feed-fail small muted" hidden>X didn't show this timeline here. Log in to X in this browser, or <a href="https://x.com/${encodeURIComponent(h)}" target="_blank" rel="noopener">open @${esc(h)} on X</a>.</p></article>`).join('')}</div>`
    : `<div class="card feed-empty"><p>No accounts yet. Add the X accounts that post decodes, for example the handle without the @.</p></div>`}`;
  if (!list.length) return;
  const grid = el.querySelector('.feed-grid');
  feedWidgets().then(tw => tw.widgets.load(grid)).catch(() => {});
  setTimeout(() => { if (view !== 'feed') return; grid.querySelectorAll('.feed-card').forEach(c => { const f = c.querySelector('iframe'); if (!f || f.offsetHeight < 80) c.querySelector('.feed-fail').hidden = false; }); }, 9000);
}
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-feed-add]'); if (!f) return; e.preventDefault();
  const h = f.h.value.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '').split(/[/?#]/)[0];
  if (!/^[A-Za-z0-9_]{1,15}$/.test(h)) { toast('That is not an X handle'); return; }
  const list = feedList(); if (list.some(x => x.toLowerCase() === h.toLowerCase())) { toast('@' + h + ' is already in the feed'); return; }
  list.push(h); feedSave(list); feedSel = 'all'; renderFeed(); toast('Added @' + h);
});
document.addEventListener('click', e => {
  const s = e.target.closest('[data-feed-sel]'); if (s) { feedSel = s.dataset.feedSel; renderFeed(); return; }
  const d = e.target.closest('[data-feed-del]'); if (d) { feedSave(feedList().filter(x => x !== d.dataset.feedDel)); renderFeed(); toast('Removed @' + d.dataset.feedDel); }
});
