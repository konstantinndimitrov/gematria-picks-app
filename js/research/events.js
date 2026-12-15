/* ---- events ---- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-rtab],[data-ract],[data-rfil],[data-ropen]'); if (!b || !b.closest('#resBody')) return;
  if (b.dataset.rtab) { RS.tab = b.dataset.rtab; renderResearch(); return; }
  if (b.dataset.rfil) { RS.filter = b.dataset.rfil; renderResearch(); return; }
  if (b.dataset.ropen) { const [sid, i] = b.dataset.ropen.split(':'); const s = SEAS.find(x => x.id === sid), m = s?.matches?.[+i]; if (!m) return; S.game = loadGame(clone(m.game)); whyTab = null; touch(); location.hash = '#prediction'; showView(); toast(`Loaded ${m.title}. Final score ${m.result.home}-${m.result.away}`); return; }
  const a = b.dataset.ract, s = SEAS.find(x => x.id === b.dataset.sid);
  if (a === 'add') $('fileIn').click();
  else if (a === 'ship') { b.disabled = true; b.textContent = 'Loading…'; try { await loadBacktest(await fetch('data/seasons/' + b.dataset.file).then(r => r.json())); } catch (err) { toast('That season could not be loaded'); } renderResearch(); }
  else if (a === 'tab-seasons') { RS.tab = 'seasons'; renderResearch(); }
  else if (a === 'run') seasonRun(s);
  else if (a === 'stop') { if (RUN) RUN.cancel = true; }
  else if (a === 'rep') { RS.open = RS.open === s.id ? null : s.id; renderResearch(); }
  else if (a === 'list') { RS.list = RS.list === s.id ? null : s.id; renderResearch(); }
  else if (a === 'del') { if (RUN?.s === s) RUN.cancel = true; SEAS = SEAS.filter(x => x !== s); try { await IDB.del(s.id); } catch (err) {} renderResearch(); toast(`${s.name} removed`); }
  else if (a === 'tune') btApply(s, true);
  else if (a === 'untune') btApply(null, false);
  else if (a === 'test') { testRule(); renderResearch(); }
  else if (a === 'reset') { RS.rule = { target: 'result', cat: '', ck: '', whose: 'any', grp: '', kind: '', hop: 1, num: '', text: '', twin: false }; RS.ruleRes = null; renderResearch(); }
  else if (a === 'save') { testRule(); S.set.rules = [{ f: { ...RS.rule }, last: summaryOf(RS.ruleRes) }, ...(S.set.rules || [])].slice(0, 40); persist(); renderResearch(); toast('Idea saved'); }
  else if (a === 'load') { const r = S.set.rules[+b.dataset.ri]; if (!r) return; RS.rule = { ...r.f }; testRule(); r.last = summaryOf(RS.ruleRes); persist(); renderResearch(); }
  else if (a === 'unsave') { S.set.rules.splice(+b.dataset.ri, 1); persist(); renderResearch(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (!t.closest?.('#resBody')) return;
  if (t.id === 'rsTrials') RS.trials = +t.value;
  else if (t.id === 'rsTuned') RS.tuned = t.checked;
  else if (t.id === 'rsChain') RS.chain = t.checked;
  else if (t.dataset.qf) { RS.qf[t.dataset.qf] = t.value; if (RS.q) { doSearch(); $('rsOut').innerHTML = resultsHTML(RS.searchRes, false); } }
  else if (t.dataset.rf && !(t.tagName === 'INPUT' && t.type !== 'checkbox')) { RS.rule[t.dataset.rf] = t.type === 'checkbox' ? t.checked : t.value; if (t.dataset.rf === 'target') { RS.rule.grp = ''; RS.ruleRes = null; } renderResearch(); }
});
document.addEventListener('input', e => { const t = e.target; if (!t.closest?.('#resBody') || !t.dataset.rf || t.tagName !== 'INPUT' || t.type === 'checkbox') return; RS.rule[t.dataset.rf] = t.value; const n = $('rsName'); if (n) n.textContent = ruleName(RS.rule); });
document.addEventListener('submit', e => { if (e.target.id !== 'rsSearch') return; e.preventDefault(); RS.q = $('rsQ').value; doSearch(); $('rsOut').innerHTML = RS.searchRes ? resultsHTML(RS.searchRes, false) : ''; animateIn($('rsOut')); });
BOOT.push(seasonsLoad);
