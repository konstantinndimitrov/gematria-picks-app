/* ---------- feed: X accounts that post decodes ----------
   X no longer serves profile timelines to embeds ("Rate limit exceeded"), so the feed holds posts you paste:
   each one shows as X's own embedded post, filed under its account. Everything is kept in this browser. */
const FEED_KEY = 'gp-feed', FEED_POSTS = 'gp-feed-posts';
const feedGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (e) { return d; } };
const feedPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
function feedList() { const a = feedGet(FEED_KEY, []); return Array.isArray(a) ? a : []; }
function feedSave(a) { feedPut(FEED_KEY, a); }
function feedPosts() { const o = feedGet(FEED_POSTS, {}); return o && typeof o === 'object' ? o : {}; }
let feedSel = 'all', feedJs = null;
function feedWidgets() {
  if (window.twttr?.widgets) return Promise.resolve(window.twttr);
  if (!feedJs) feedJs = new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.charset = 'utf-8'; s.onload = () => (window.twttr?.ready ? twttr.ready(ok) : ok(window.twttr)); s.onerror = () => { feedJs = null; bad(); }; document.head.appendChild(s); });
  return feedJs;
}
// "x.com/name/status/123", "@name" or "name" → { h, id }
function feedParse(txt) {
  const t = String(txt || '').trim(), m = t.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{1,25})/i);
  if (m) return { h: m[1], id: m[2] };
  const p = t.replace(/^@/, '').replace(/^https?:\/\/(www\.|mobile\.)?(x|twitter)\.com\//i, '').split(/[/?#]/)[0];
  return /^[A-Za-z0-9_]{1,15}$/.test(p) ? { h: p } : null;
}
const feedNewest = (a, b) => (b.length - a.length) || (b < a ? -1 : b > a ? 1 : 0); // post ids grow over time
function feedAddPost(h, id) {
  const list = feedList(); let acc = list.find(x => x.toLowerCase() === h.toLowerCase());
  if (!acc) { acc = h; list.push(h); feedSave(list); }
  const P = feedPosts(), arr = P[acc] || []; if (arr.includes(id)) return 'have';
  P[acc] = [id, ...arr].sort(feedNewest); feedPut(FEED_POSTS, P); return acc;
}
function renderFeed() {
  renderPostCheck();
  const list = feedList(), P = feedPosts(), el = $('feedBody'); if (!el) return;
  if (feedSel !== 'all' && !list.includes(feedSel)) feedSel = 'all';
  const dark = document.documentElement.dataset.theme !== 'light';
  const shown = feedSel === 'all' ? list : [feedSel], total = list.reduce((n, h) => n + (P[h] || []).length, 0);
  const post = (h, id) => `<div class="feed-post" data-feed-post="${id}"><blockquote class="twitter-tweet" data-theme="${dark ? 'dark' : 'light'}" data-dnt="true" data-conversation="none"><a href="https://twitter.com/${encodeURIComponent(h)}/status/${id}">Loading post…</a></blockquote>
    <div class="feed-post-foot"><a href="https://x.com/${encodeURIComponent(h)}/status/${id}" target="_blank" rel="noopener">Open on X ↗</a><button type="button" class="feed-rm" data-feed-rm="${esc(h)}|${id}">Remove</button></div></div>`;
  el.innerHTML = `<div class="card feed-top"><form class="feed-add" data-feed-add><label class="fld"><span>Add an account or paste a post link</span><div class="feed-in"><input name="h" placeholder="@handle or x.com/…/status/…" maxlength="200" autocomplete="off" spellcheck="false"></div></label><button type="submit">Add</button></form>
    ${list.length ? `<div class="feed-acc" role="group" aria-label="Accounts"><button type="button" data-feed-sel="all" class="${feedSel === 'all' ? 'on' : ''}">All (${total})</button>${list.map(h => `<span class="feed-chip${feedSel === h ? ' on' : ''}"><button type="button" data-feed-sel="${esc(h)}">@${esc(h)} <b class="num">${(P[h] || []).length}</b></button><button type="button" class="feed-x" data-feed-del="${esc(h)}" aria-label="Remove @${esc(h)} and its posts">×</button></span>`).join('')}</div>` : ''}
    <p class="small muted">Copy a post's link on X (Share → Copy link) and paste it here. It shows under its account, newest first.</p></div>
    ${list.length ? `<div class="feed-grid${feedSel === 'all' ? '' : ' one'}">${shown.map(h => { const ids = P[h] || []; return `<section class="card feed-card"><header><b>@${esc(h)}</b><a href="https://x.com/${encodeURIComponent(h)}" target="_blank" rel="noopener">Profile on X ↗</a></header>
      <form class="feed-add feed-add-in" data-feed-add data-feed-for="${esc(h)}"><input name="h" placeholder="Paste a post link from @${esc(h)}" maxlength="200" autocomplete="off" spellcheck="false" aria-label="Paste a post link from @${esc(h)}"><button type="submit">Add</button></form>
      <div class="feed-posts">${ids.length ? ids.map(id => post(h, id)).join('') : `<p class="small muted feed-none">No posts yet. Paste a link above.</p>`}</div></section>`; }).join('')}</div>`
    : `<div class="card feed-empty"><p>No accounts yet. Add a handle, or paste a post link and its account is added for you.</p></div>`}`;
  const grid = el.querySelector('.feed-grid'); if (!grid || !grid.querySelector('.twitter-tweet')) return;
  feedWidgets().then(tw => tw.widgets.load(grid)).catch(() => grid.querySelectorAll('.twitter-tweet a').forEach(a => { a.textContent = 'X did not load this post. Open it on X ↗'; }));
}
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-feed-add]'); if (!f) return; e.preventDefault();
  const r = feedParse(f.h.value), forH = f.dataset.feedFor;
  if (!r) { toast('Paste an X handle or a post link'); return; }
  if (r.id) {
    if (forH && r.h.toLowerCase() !== forH.toLowerCase()) toast(`That post is by @${r.h}: filed under @${r.h}`);
    const acc = feedAddPost(r.h, r.id); if (acc === 'have') { toast('That post is already in the feed'); return; }
    if (!forH || forH.toLowerCase() === r.h.toLowerCase()) toast('Post added under @' + acc);
  } else {
    if (forH) { toast('Paste a post link (x.com/…/status/…)'); return; }
    const list = feedList(); if (list.some(x => x.toLowerCase() === r.h.toLowerCase())) { toast('@' + r.h + ' is already in the feed'); return; }
    list.push(r.h); feedSave(list); toast('Added @' + r.h);
  }
  renderFeed();
});
document.addEventListener('click', e => {
  const s = e.target.closest('[data-feed-sel]'); if (s) { feedSel = s.dataset.feedSel; renderFeed(); return; }
  const d = e.target.closest('[data-feed-del]'); if (d) { const h = d.dataset.feedDel; feedSave(feedList().filter(x => x !== h)); const P = feedPosts(); delete P[h]; feedPut(FEED_POSTS, P); renderFeed(); toast('Removed @' + h); return; }
  const r = e.target.closest('[data-feed-rm]'); if (r) { const [h, id] = r.dataset.feedRm.split('|'), P = feedPosts(); P[h] = (P[h] || []).filter(x => x !== id); feedPut(FEED_POSTS, P); renderFeed(); toast('Post removed'); }
});
