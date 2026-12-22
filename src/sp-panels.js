// The side panels of the sub-project's card: what each of its lines opens (the ones on a contractor,
// the State Audit, the bids, the amendments, the money of a contract and the rules are in drawers.js).
'use strict';

const pnl = (title, ...body) => h('section', null, title ? h('h3', null, title) : null, body);
const cdList = (items) => h('ul', { class: 'cd-ul' }, items.map((x) => h('li', null, x)));
// A panel that is drawn anew in place after its own changes; the body gets that redraw.
function livePanel(title, sub, body) {
  let box;
  const draw = () => fill(box, body(draw));
  box = drawer(title, sub, () => body(draw));
  return draw;
}
// The sub-project as it is now: a panel outlives the picture it was opened from.
const freshSp = (r) => spRowOf(r.code) || r;

// ---- the matter, the passport, the team's status ----------------------------------------------------

// "Reviewed" and "Remind": the matter leaves the list, with undo.
async function tdReview(items, patch) {
  const p = Object.assign({ by: myExpert(), at: new Date().toISOString() }, patch);
  if (await tdSet(items, p)) toast(p.st === 'later' ? rt('tdLaterToast', { date: fdate(p.until) }) : rt('tdDoneToast'), { long: true, action: { label: rt('tdUndo'), run: () => tdSet(items, null) } });
}
function openMatterDrawer(r, x) {
  const c = (primaryWorks(r) || {}).contract, id = x.id || (x.items[0] || {}).id || '', close = (patch) => { closeSheet(); tdReview(x.items, patch); };
  const at = String(x.href || '').split('#')[1] || '', place = /^\/tracked\//.test(at) ? [rt('tdOpenC'), x.href] : /\/procurement/.test(at) ? [rt('tab_procurement'), x.href] : /\/finance/.test(at) ? [rt('tab_finance'), x.href] : null;
  drawer(x.title, r.code, [
    pnl(rt('cdToDo'), h('p', null, x.todo)),
    (x.more || []).length ? pnl(rt('cdFacts'), cdList(x.more)) : null,
    x.table ? pnl(null, h('table', { class: 'cd-table' }, h('tbody', null, x.table.map((y) => h('tr', null, h('td', null, h('b', null, y.name), h('small', null, join(y.rs.map((q) => q.code), ', '))), h('td', { class: 'num' }, y.val)))))) : null,
    pnl(null, h('div', { class: 'row' },
      h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: () => close({ st: 'done' }) }, icon('check'), rt('tdReviewed')),
      h('button', { class: 'btn btn-sm', type: 'button', onclick: () => close({ st: 'later', until: addDays(today(), 7) }) }, rt('tdLater')),
      c && /\|(late|end|terms)\|/.test(id) ? h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openTermDrawer(r, c.id) }, rt('cdTermChanges')) : null,
      place ? h('a', { class: 'btn btn-sm', href: place[1], onclick: closeSheet }, place[0]) : null)),
  ]);
}
function openPassportDrawer(r) {
  const tt = r.t || {}, t0 = ((primaryWorks(r) || {}).tender) || ((r.pz || {}).tenders || [])[0] || {}, sv = subvMatch(r);
  const own = r.overrides && Object.keys(r.overrides).some((k) => k !== 'name_uk_mt');
  drawer(rt('cdPassportT'), r.code, [
    pnl(null, kv([
      [rt('cdFullName'), tt.name_uk || (tt.name_uk_mt ? h('span', null, tt.name_uk_mt, ' ', h('span', { class: 'mt-tag', title: rt('mtHint') }, rt('mtTag'))) : null)],
      [rt('cdEnName'), tt.name_en],
      [t('dos.buyer'), join([t0.buyer_name, t0.buyer], ', ')],
      [rt('cdBen'), join([tt.beneficiary, tt.beneficiary_id], ', ')],
      [rt('f_programme'), join([tt.programme, tt.batch && 'Batch ' + tt.batch, tt.office], ', ')],
      [rt('colRegion'), spRegion(r)],
      [rt('cdManager'), spManager(r)],
      [rt('cdStage'), rt('stage_' + spStage(r).stage) + (spStage(r).from === 'table' ? ' (' + rt('cdStageT') + ')' : '')],
    ])),
    tt.manual || own ? pnl(null, h('p', { class: 'muted small' }, rt(tt.manual ? 'cdManual' : 'overriddenHint'))) : null,
    pnl(null, h('div', { class: 'row' }, h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: () => addSpDialog(freshSp(r)) }, icon('edit'), rt('editSp')),
      spDream(r) ? ext(dreamUrl(spDream(r)), 'DREAM') : null, sv && sv.url ? ext(sv.url, rt('cmuOrder', { n: String(sv.nreg || '').replace(/-(\d{4})-[рп]$/, ' ($1)') })) : null)),
  ]);
}
function openStatusDrawer(r) {
  const tt = r.t || {}, s = spStatus(r);
  const pct = h('input', { class: 'input', type: 'number', min: 0, max: 100, step: 1, inputmode: 'numeric', value: pctOf(s.pct) != null ? pctOf(s.pct) : '' });
  const day = h('input', { class: 'input', type: 'date', value: today() });
  const text = h('textarea', { class: 'input cd-ta', rows: 12, maxlength: 4000 }); text.value = s.comment || '';
  const msg = h('span', { class: 'small' });
  const save = h('button', { class: 'btn btn-dark', type: 'button', onclick: async () => {
    save.disabled = true;
    try {
      await saveWork(r, (w) => { w.status = { pct: pct.value === '' ? null : Math.max(0, Math.min(100, Number(pct.value))) / 100, upd: day.value || today(), comment: text.value.trim().slice(0, 4000), by: myExpert(), at: new Date().toISOString() }; });
      closeSheet(); toast(rt('saved'));
    } catch (e) { fill(msg, h('span', { class: 'bad' }, e.message)); save.disabled = false; }
  } }, icon('check'), rt('stSave'));
  drawer(rt('cdStatus'), s.upd ? rt(s.app ? 'stUpdApp' : 'stUpdTable', { date: fdate(s.upd), who: s.by || '' }) : r.code, [
    pnl(null, h('div', { class: 'st-row' }, h('label', { class: 'field' }, h('span', null, rt('stPct')), pct), h('label', { class: 'field' }, h('span', null, rt('stUpd')), day)),
      h('label', { class: 'field' }, h('span', null, rt('stComment')), text), h('div', { class: 'row', style: 'margin-top:12px' }, save, msg)),
    s.app && tt.comment && tt.comment !== s.comment ? pnl(rt('stTableWas', { date: tt.upd ? fdate(tt.upd) : '—' }), h('p', { class: 'small muted' }, tt.comment)) : null,
  ]);
}

// ---- one risk: its rating, what it rests on, the fact for the Red Flag -------------------------------

function openRiskDrawer(r0, k) {
  let low;  // the rating asked for while a 3 is being lowered: it needs a reason first
  const body = (draw) => {
    const r = freshSp(r0), sc = scoresOf(r), items = (allRisk(r) || {})[k] || [], score = sc.scores[k], so = (r.signoff || {})[k], n = (r.scoreNotes || {})[k] || {};
    const log = (r.scoreLog || []).filter((x) => x.k === k).slice().reverse();
    const put = async (v, why) => { try { await saveScores(freshSp(r0), { [k]: v }, why); low = undefined; toast(rt(why ? 'lowerSent' : 'saved')); draw(); } catch (e) { toast(e.message, { bad: true }); } };
    const pick = (v) => { if (score === 3 && (v == null || v < 3)) { low = v; draw(); } else if (v !== score || sc.from[k] !== 'own') put(v); };
    const why = h('textarea', { class: 'input cd-ta', rows: 3, maxlength: 1000, placeholder: rt('lowerWhyPh'), 'aria-label': rt('lowerWhy') }), msg = h('span', { class: 'small' });
    const fact = h('textarea', { class: 'input cd-ta', rows: 4, maxlength: 2000, placeholder: rt('factPh'), 'aria-label': rt('factLabel2') }), said = h('p', { class: 'faint small' }, n.at ? rt('factBy', { who: n.by || '—', date: fdate(String(n.at).slice(0, 10)) }) + (n.auto ? ' · ' + rt('factAuto') : '') : '');
    fact.value = n.text || '';
    fact.addEventListener('blur', async () => {
      const v = fact.value.trim();
      if (v === (n.text || '')) return;
      try { await cloud.updateRegistry(r.code, { scoreNotes: { [k]: v ? { text: v, by: myExpert(), at: new Date().toISOString(), auto: false } : cloud.DEL() } }); n.text = v; fill(said, rt('saved')); }
      catch (e) { fill(said, h('span', { class: 'bad' }, e.message)); }
    });
    const mine = so && so.uid && so.uid === ((state.user || {}).uid || '');
    return [
      k === 'rx' ? null : pnl(rt('cdScore'),
        h('div', { class: 'cd-pick' }, [1, 2, 3].map((v) => h('button', { type: 'button', class: 'score-pick s' + (v === score ? v : 0), 'aria-pressed': v === score ? 'true' : 'false', 'aria-label': v + ' — ' + rt('lvl' + v), title: rt('lvl' + v), onclick: () => pick(v) }, String(v))),
          h('span', { class: 'muted small' }, rt(score == null ? 'cdUnrated' : 'from_' + sc.from[k])),
          sc.from[k] === 'own' ? h('button', { type: 'button', class: 'linklike small', onclick: () => pick(null) }, rt('cdUnset')) : sc.from[k] === 'hint' ? h('button', { type: 'button', class: 'linklike small', onclick: () => put(score) }, rt('cdConfirm')) : null),
        sc.conflict[k] ? h('p', { class: 'small bad' }, rt('conflictLine', { sug: sc.conflict[k], score })) : null,
        low !== undefined ? h('div', { class: 'cd-lower' }, h('b', null, rt('lowerTitle', { k: rt(k), v: low == null ? '–' : low })), h('p', { class: 'muted small' }, rt('lowerLead')), why,
          h('div', { class: 'row' }, h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: () => { if (why.value.trim().length < 10) { fill(msg, h('span', { class: 'bad' }, rt('lowerWhyNeed'))); return; } put(low, why.value.trim()); } }, rt('lowerOk')),
            h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { low = undefined; draw(); } }, rt('cancel')), msg)) : null,
        so && (score == null || score < 3) ? h('div', { class: 'cd-lower' }, h('p', { class: 'small' }, so.ok ? rt('signoffOk', { who: so.ok, date: fdate(String(so.okAt || '').slice(0, 10)) }) : rt('signoffWait', { who: so.by || '—', date: fdate(String(so.at || '').slice(0, 10)) }), so.why ? ' «' + so.why + '»' : ''),
          so.ok ? null : mine ? h('p', { class: 'faint small' }, rt('signoffSelf')) : h('button', { class: 'btn btn-sm', type: 'button', onclick: async () => {
            try { await cloud.updateRegistry(r.code, { signoff: { [k]: Object.assign({}, so, { ok: myExpert(), okUid: (state.user || {}).uid || '', okAt: new Date().toISOString() }) } }); draw(); } catch (e) { toast(e.message, { bad: true }); }
          } }, icon('check'), rt('signoffBtn'))) : null),
      pnl(rt('cdSeen'), items.length ? cdList(items.map((x) => factLink(r, k, x))) : h('p', { class: 'muted' }, rt(sc.suggested[k] === 1 ? 'drNothingFound' : 'cdNoData'))),
      k !== 'rx' && (score === 2 || score === 3 || n.text) ? pnl(rt('cdFactT'), fact, said) : null,
      pnl(rt('ruleLabel'), h('p', { class: 'muted small' }, rt('rule_' + k))),
      log.length ? pnl(rt('drHistory', { n: log.length }), log.map((x) => cdEv(fdate(String(x.at).slice(0, 10)), rt('drChanged', { from: x.from == null ? '–' : x.from, to: x.to == null ? '–' : x.to, who: x.by || '—' }), x.why))) : null,
      entriesFor(r, 'risk:' + k),
    ];
  };
  livePanel(rt(k), basisLine(r0), body);
}
function openReconcileDrawer(r) {
  const rows = reconcileRows(r), L = [rt('rcField'), rt('rcTable'), rt('rcLive'), rt('rcSource')], miss = mrdMissing(r);
  drawer(rt('cdCheckT'), basisLine(r), [
    pnl(null, h('div', { class: 'scroll' }, h('table', { class: 'cd-table' }, h('thead', null, h('tr', null, L.map((x) => h('th', null, x)))),
      h('tbody', null, rows.map((x) => h('tr', { class: rcDiffs([x]).length ? 'cd-diff' : '' }, h('td', { 'data-l': L[0] }, h('b', null, x[0])), h('td', { 'data-l': L[1] }, x[1] == null ? '—' : x[1]), h('td', { 'data-l': L[2] }, x[2] == null ? '—' : x[2]), h('td', { 'data-l': L[3], class: 'faint' }, x[4])))))),
      h('p', { class: 'muted small' }, rt('cdCheckHint'))),
    miss.length ? pnl(null, mrdMissingNote(r)) : null,
    pnl(null, h('div', { class: 'row' }, h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openStatusDrawer(r) }, icon('edit'), rt('rcUpdate')))),
  ]);
}

// ---- contracts and procurements ---------------------------------------------------------------------

function openContractDrawer(r, cid) {
  const it = spContracts(r).find((x) => x.c.id === cid);
  if (!it) return;
  const { c, t0, role } = it, f = contractFacts(r, it), pr = (f.row && f.row.price) || {}, sup = (c.suppliers || [])[0] || {}, term = termOf(r, c);
  const sig = ((f.row && f.row.signals) || []).filter((g) => g.severity !== 'low'), bad = ((f.row && f.row.rules) || {}).bad || [];
  const current = ((primaryWorks(r) || {}).contract || {}).id === cid, own = role !== 'works' || current;
  drawer(c.number ? rt('cdContractN', { no: noOf(c) }) : rt('cNoNumber'), join([current ? rt('cdMainC') : role === 'works' ? rt('cdPrevC') : rt('role_' + role), cState(c)], ', '), [
    pnl(null, kv([
      [rt('cContractor'), contractorLink(sup.name, sup.code, r)],
      [rt('cdSigned'), c.signed ? fdate(c.signed) : null],
      [rt('cPrice'), pr.first && pr.now && Math.abs(pr.now - pr.first) > 1 ? [uah(pr.first), ' → ', h('b', null, uah(pr.now)), ' (' + (pr.change_pct > 0 ? '+' : '') + pr.change_pct + '%)'] : f.value ? uah(f.value) : null],
      [rt('cTerm'), f.end ? h('span', { class: term.tone === 'bad' ? 'bad' : '' }, join([fdate(f.end), term.text], ', ')) : null],
      [rt('cdPaidL'), f.paid || f.paidPct != null ? join([f.paid ? uah(f.paid) : null, f.paidPct != null ? f.paidPct + '%' : null], ', ') : null],
      [rt('cdActsL'), f.actsPct != null ? f.actsPct + '%' : null],
      [rt('cEib'), f.eibPays.length ? join([uah(f.eib), rt('cEibN', { n: f.eibPays.length, date: fdate(f.eibPays.map((x) => x.paid).sort().pop()) })]) : null],
      [rt('mrdGuarantee'), f.mc && f.mc.guarantee != null ? ni.format(f.mc.guarantee) + '%' : null],
      [rt('mrdPcr'), role === 'works' && f.mc && f.mc.pcr != null ? f.mc.pcr || h('span', { class: 'warn-text' }, rt('mrdNoPcrShort')) : null],
    ])),
    sig.length || bad.length ? pnl(rt('cdSignals'), cdList(sig.map((g) => [h('b', null, signalTitle(g)), '. ', signalText(g)]).concat(bad.map((k) => [h('b', null, rt('sg_rules')), '. ', t('rl.k.' + k)])))) : null,
    pnl(null, cdRows([
      c.changes ? cdRow(rt('drChanges'), rt('cChangesN', { n: c.changes }), c.last_change ? rt('cdLastOn', { date: fdate(c.last_change) }) : null, () => openAmendmentsDrawer(r, cid)) : null,
      cdRow(rt('cdActsPays'), rt('cdOpenList'), null, () => openMoneyDrawer(r, cid)),
      cdRow(rt('stepTenderAny'), t0.tid, label('pzs.', t0.status), () => openProcDrawer(r, t0.tid)),
      own && current ? guaranteeRow(r, c) : null])),
    f.row ? null : pnl(null, h('p', { class: 'muted small' }, rt('cNotFollowed') + (c.status === 'active' ? '. ' + rt(isMine(r) ? 'pAuto' : 'pNotMine') : ''))),
    pnl(null, h('div', { class: 'row' }, f.row ? h('a', { class: 'btn btn-sm btn-dark', href: '#/tracked/' + f.row.key, onclick: closeSheet }, rt('cdDossier')) : null, ext(pzUrl(t0.tid), 'Prozorro'))),
    entriesFor(r, 'contract:' + cid),
  ]);
}
// A works contract the table knows and Prozorro is not linked for: the Tenders and SPs sheets' data.
function openSheetContractDrawer(r) {
  const tt = r.t || {}, x = (primaryWorks(r) || {}).sheetRow || {};
  drawer(rt('cPrimarySheet'), r.code, [
    pnl(null, kv([[rt('cContractor'), x.contractor || tt.contractor], [rt('cNumber'), x.contract_no], [rt('cPrice'), x.contract_total != null ? money(x.contract_total) : toNum(tt.contract_sum) != null ? money(toNum(tt.contract_sum)) : null],
      [rt('cTerm'), join([tt.start && fdate(tt.start), tt.completion && '→ ' + fdate(tt.completion)])], [rt('sheetPaid'), x.paid != null ? money(x.paid) : null]])),
    pnl(null, h('p', { class: 'muted small' }, rt('cdSheetHint'))),
    pnl(null, h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: () => openAddDrawer(r) }, rt('cdFind'))),
  ]);
}
function openTermDrawer(r, cid) {
  const it = spContracts(r).find((x) => x.c.id === cid);
  if (!it) return;
  const { c } = it, term = termOf(r, c), m = mrdTermOf(r, c), st = spStatus(r), row = rowFor({ cid });
  drawer(rt('cdTermT'), noOf(c), async () => {
    const s = row ? await loadTracked(row.key).catch(() => null) : null;
    const ch = ((s && s.contract && s.contract.changes) || []).filter((x) => (x.types || []).some((y) => /duration|fiscalYear/i.test(y))).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    return [pnl(null, kv([[rt('cdInPz'), join([fdate(c.end), term.text], ', ')], [rt('cdInMrd'), m ? fdate(m) : null], [rt('cdDoneL'), pctOf(st.pct) != null ? pctOf(st.pct) + '%' : null], [rt('cdActsL'), row && row.acts_pct != null ? Math.round(row.acts_pct) + '%' : null]])),
      s ? pnl(rt('cdTermAdds'), ch.length ? ch.map((x) => cdEv(fdate(x.date), rt('cdAddN', { n: x.number || '—' }), (x.types || []).map((y) => label('pzr.', y)).join(', '))) : h('p', { class: 'muted' }, rt('cdTermNone'))) : null,
      c.changes ? pnl(null, h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openAmendmentsDrawer(r, cid) }, rt('cdAllAdds', { n: c.changes }))) : null];
  });
}
// Supervision or the engineer with no contract found: what Mindev paid for it all the same.
function openServiceDrawer(r, role) {
  const pays = mrdPaysOf(r, role, null).filter((x) => x.paid).sort((a, b) => String(b.paid).localeCompare(String(a.paid))), invest = toNum((r.t || {}).invest_eur);
  drawer(rt('role_' + role), rt('cdNoContract'), [
    role === 'csc' && invest ? pnl(null, h('p', null, rt(invest < 3e6 ? 'cdCscNo' : 'cdCscYes', { sum: eur(invest) }))) : null,
    pays.length ? pnl(rt('cdMrdPays'), pays.map((x) => cdEv(fdate(x.paid), uah((x.eib || 0) + (x.local || 0)), join([x.note, x.comment && x.comment !== 'опрацьовано' ? x.comment : null])))) : null,
    pnl(null, h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: () => openAddDrawer(r) }, icon('search'), rt('cdFind'))),
  ]);
}
const procKey = (it, r) => it.tid || 's' + (r.tenders || []).indexOf(it.x);
// One procurement in full: the dates and bids, the rules, control, the contracts, the team's marks;
// the Tenders sheet and what the monitor's own snapshot adds are folded below.
function openProcDrawer(r, key) {
  const it = procItems(r).find((i) => procKey(i, r) === key);
  if (!it) { toast(rt('pdNotFound')); return; }
  const { t0, x, tid } = it, T = t0 || {}, X = x || {}, p = procText(r, it), main = tid && primaryTids(r).has(tid), row = tid ? rowFor({ tid }) : null;
  const dd = (d) => (d ? fdate(String(d).slice(0, 10)) : null), yes = (b) => (b === true ? rt('pdYes') : b === false ? rt('pdNo') : b), last = t0 ? bidDay(r, t0) : null;
  const days = dayDiff(T.date || X.issued, T.deadline || X.opening), cp = T.complaints || {}, sa = T.sasu || {}, bids = T.bids != null ? T.bids : X.bidders_n;
  const fold = (title, body) => h('details', { class: 'cd-calm' }, h('summary', null, title), body);
  const info = tid ? infoHints(r).filter((q) => q.text.startsWith(tid + ': ')) : [];
  drawer(rt('cdTenderN', { tid: tid || X.name || '' }), join([main ? rt('cdMainT') : rt('role_' + it.role) + ', ' + rt('cdInfoOnly'), procStatus(it).toLowerCase()], ', '), [
    p.names.length ? pnl(rt('cdRulesBad'), cdList(p.names)) : null,
    pnl(null, h('p', null, T.title || X.name || ''), kv([
      [t('dos.buyer'), T.buyer_name ? party(T.buyer_name, T.buyer) : null],
      [rt('pMethod'), (T.method ? label('pzt.', T.method) : X.method) || null],
      [rt('pExpected'), T.value ? money(T.value.amount, T.value.currency) : X.est != null ? money(X.est) : null],
      [rt('pdIssued'), dd(T.date || X.issued)],
      [rt(RUN.includes(T.status) ? 'cdLastDay' : 'pdOpening'), join([RUN.includes(T.status) && last ? fdate(last) : dd(T.deadline || X.opening), days != null ? rt('pDays', { n: days }) : null])],
      [rt('pdAuction'), dd(X.auction)], [rt('pdAward'), dd(X.award)],
      [rt('pBids'), bids != null ? join([String(bids), T.disqualified ? rt('pRejected', { n: T.disqualified }) : null]) : null],
      [rt('pdCpv'), T.cpv || null], [rt('pdFunders'), (T.funders || []).map((f) => f.name || f.code).join(', ') || null],
    ])),
    pnl(null, cdRows([
      ...(T.contracts || []).filter((c) => c.status !== 'cancelled').map((c) => contractRow(r, { c, t0, role: it.role }, rt('stContract'))),
      tid ? cdRow(rt('drBids'), cp.n ? rt('pAmcu', { n: cp.n, open: cp.open || 0 }) : rt('cdOpenList'), null, () => openAmcuAndBidsDrawer(r, tid), cp.open ? 'warn' : '') : null,
      sa.n ? sasuRow(r, T) : null,
      tid ? cdRow(rt('sheetRules'), p.names.length ? rt('cdRulesBadN', { n: p.names.length }) : rt('cdOpenList'), null, () => openRulesDrawer(r, tid)) : null])),
    X.contractor && !(T.contracts || []).length ? pnl(rt('pContract'), h('p', null, join([X.contractor, X.contractor_id, X.contract_no && '№ ' + X.contract_no, dd(X.contract_date), X.contract_total != null ? money(X.contract_total) : null]))) : null,
    info.length ? pnl(rt('cdSeen'), cdList(info.map((q) => q.text.slice(tid.length + 2)))) : null,
    tid ? pnl(rt('pdMarks'), marksRow(r, tid)) : null,
    x ? pnl(null, fold(rt('pdSheet'), kv([
      [rt('pdAnalyst'), X.analyst], [rt('pdKind'), X.kind], [rt('pdStatus'), X.status], [rt('pdQr'), yes(X.qr)], [rt('pdAmcuTd'), join([X.amcu_td, X.amcu_td_status])], [rt('pdAmcuEval'), join([X.amcu_eval, X.amcu_eval_status])], [rt('pdSasuSheet'), X.sasu || null],
      [rt('pdBidders'), X.bidders ? String(X.bidders).split(/\n|;\s*/).filter(Boolean).map((b) => h('div', null, b)) : null], [rt('pdEval'), join([X.eval_report, dd(X.eval_date)])],
      [rt('pdAc'), join([yes(X.ac), X.ac_flag])], [rt('pdPrice'), join([yes(X.price), X.price_flag])], [rt('pdContractor'), join([X.contractor, X.contractor_en, X.contractor_id])],
      [rt('pdContractNo'), join([X.contract_no && '№ ' + X.contract_no, dd(X.contract_date), X.contract_end ? rt('pTo', { date: dd(X.contract_end) }) : null])], [rt('pdDuration'), X.duration != null ? rt('pdMonths', { n: X.duration }) : null],
      [rt('pdTotal'), X.contract_total != null ? money(X.contract_total) : null], [rt('pdCo'), join([X.co_eib != null ? rt('pdCoEib', { sum: money(X.co_eib) }) : null, X.co_local != null ? rt('pdCoLocal', { sum: money(X.co_local) }) : null])],
      [rt('pdMods'), join([X.mods, X.mods_link])], [rt('sheetPaid'), join([X.paid != null ? money(X.paid) : null, X.paid_eib != null ? rt('pdCoEib', { sum: money(X.paid_eib) }) : null, X.paid_local != null ? rt('pdCoLocal', { sum: money(X.paid_local) }) : null])],
      [rt('pdLink'), X.contract_link ? (/^https?:/.test(X.contract_link) ? ext(X.contract_link, rt('pdOpen')) : X.contract_link) : null], [rt('pdObs'), X.obs], [rt('pdExecObs'), X.exec_obs],
    ]))) : null,
    pnl(null, h('div', { class: 'row' }, row ? h('a', { class: 'btn btn-sm btn-dark', href: '#/tracked/' + row.key, onclick: closeSheet }, rt('cdDossier')) : null, tid ? ext(pzUrl(tid), 'Prozorro') : null, T.dream_id ? ext(dreamUrl(T.dream_id), 'DREAM') : null,
      tid ? h('button', { class: 'btn btn-sm', type: 'button', title: rt('pUnlinkHint'), onclick: async () => {
        try { await cloud.linkTids(r.code, { remove: [tid] }); closeSheet(); toast(rt('cdUnlinked', { tid }), { long: true, action: { label: rt('tdUndo'), run: () => cloud.linkTids(r.code, { add: [tid] }).then(() => refreshSp(withLinks(r, [tid]))).catch((e) => toast(e.message, { bad: true })) } }); } catch (e) { toast(e.message, { bad: true }); }
      } }, rt('unlink')) : null)),
    tid ? entriesFor(r, 'tender:' + tid) : null,
  ]);
}
// The sub-project as it is now with these procurements linked (just saved, maybe not back yet).
function withLinks(r, add) {
  const cur = freshSp(r), link = cur.link || {};
  return Object.assign({}, cur, { link: { tids: [...new Set((link.tids || []).concat(add))], off: (link.off || []).filter((y) => !add.includes(y)), auto: link.auto || [] } });
}
// Adding a procurement: those found by the name, by its id, or a search in Prozorro.
function openAddDrawer(r0) {
  const body = (draw) => {
    const r = freshSp(r0), tids = spTids(r), cands = spCands(r), msg = h('p', { class: 'small' }), find = h('div');
    const link = async (ids) => { await cloud.linkTids(r.code, { add: ids }); fill(msg, rt('linkLoading')); await refreshSp(withLinks(r, ids)); toast(rt('linkDone', { list: ids.join(', ') })); draw(); };
    const linkBtn = (ids, text) => h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; try { await link(ids); } catch (err) { b.disabled = false; toast(err.message, { bad: true }); } } }, text);
    const rows = (list) => list.map((x) => h('div', { class: 'cd-cand' }, h('div', null, h('b', null, x.title), h('small', null, join([x.role ? t('rel.role.' + x.role) : null, x.tid, x.buyer_name, label('pzs.', x.status), x.value ? money(x.value.amount, x.value.currency) : null]))),
      h('div', { class: 'row' }, ext(pzUrl(x.tid), 'Prozorro'), linkBtn([x.tid], rt('link')))));
    const id = h('input', { class: 'input grow', placeholder: rt('linkPh'), 'aria-label': rt('linkTitle') });
    const byId = async (e) => {
      const ids = [...new Set(String(id.value).match(PZ_ID) || [])].filter((x) => !tids.includes(x)), b = e.currentTarget;
      if (!ids.length) { fill(msg, h('span', { class: 'bad' }, rt(id.value.trim() ? 'linkBad' : 'linkEmpty'))); return; }
      b.disabled = true; fill(msg, rt('linkChecking'));
      const ok = [], bad = [];
      for (const x of ids) { try { const d = await pzProxy({ action: 'tender', tid: x }); (d && d.tender && !d.tender.error ? ok : bad).push(x); } catch (err) { bad.push(x); } }
      try { if (ok.length) await link(ok); if (bad.length) { b.disabled = false; fill(msg, h('span', { class: 'bad' }, rt('linkNotFound', { list: bad.join(', ') }))); } } catch (err) { b.disabled = false; fill(msg, h('span', { class: 'bad' }, err.message)); }
    };
    const add = h('button', { class: 'btn btn-dark', type: 'button', onclick: byId }, rt('link'));
    id.addEventListener('keydown', (e) => { if (e.key === 'Enter') add.click(); });
    const search = async () => {
      const q = objectName(spNameUk(r)).split(/\s+/).slice(0, 12).join(' ');
      if (q.length < 12) { fill(find, h('p', { class: 'muted small' }, t('qs.none'))); return; }
      fill(find, h('p', { class: 'muted small' }, t('ui.loading')));
      try { const list = ((await pzProxy({ action: 'search', kind: 'tenders', text: q })).items || []).filter((x) => !tids.includes(x.tid)); fill(find, list.length ? rows(list) : h('p', { class: 'muted small' }, t('qs.none'))); }
      catch (e) { fill(find, h('p', { class: 'small bad' }, e.message)); }
    };
    return [
      pnl(rt('cdById'), h('div', { class: 'row add-row' }, id, add), h('p', { class: 'muted small' }, rt('linkHint')), msg),
      cands.length ? pnl(rt('cdFoundN', { n: cands.length }), h('p', { class: 'muted small' }, rt('candHint')), rows(cands), cands.length > 1 ? h('div', { class: 'cd-more' }, linkBtn(cands.map((x) => x.tid), rt('linkAll', { n: cands.length }))) : null) : null,
      pnl(rt('cdSearchPz'), h('button', { class: 'btn btn-sm', type: 'button', onclick: search }, icon('search'), rt('findByName')), find),
    ];
  };
  livePanel(rt('pAdd'), r0.code, body);
}
function openGuaranteesDrawer(r0) {
  const body = (draw) => { const r = freshSp(r0), c = (primaryWorks(r) || {}).contract, row = c && rowFor({ cid: c.id });
    return [row && (row.checks || {}).guarantees === 'bad' ? pnl(null, h('p', { class: 'warn-text' }, rt('cGuarNoDoc'))) : null, guaranteesCard(r, draw)]; };
  livePanel(rt('gTitle'), r0.code, body);
}

// ---- money ------------------------------------------------------------------------------------------

const openSubvDrawer = (r) => drawer(rt('subvention'), r.code, () => [subventionCard(r) || h('p', { class: 'muted' }, rt('subvNotFound'))]);
function openCostDrawer(r) {
  const tt = r.t || {}, x = moneyOf(r), n = toNum, invest = n(tt.invest_eur), e = n(tt.eib_eur);
  drawer(rt('fCost'), rt('cdByTeam'), [pnl(null, kv([
    [rt('cdTotal'), invest != null ? eur(invest) : null], [rt('cdLoan'), e != null ? eur(e) + (invest ? ' (' + Math.round((e / invest) * 100) + '%)' : '') : null],
    [rt('fPrice'), x.price ? uah(x.price) : null], [rt('fEibUah'), n(tt.eib_uah) != null ? money(n(tt.eib_uah)) : null], [rt('fCoEib'), n(tt.co_eib) != null ? money(n(tt.co_eib)) : null], [rt('fCoLocal'), n(tt.co_local) != null ? money(n(tt.co_local)) : null],
    [rt('fSubvPaid'), join([n(tt.subv_paid) != null ? rt('fAll', { sum: money(n(tt.subv_paid)) }) : null, n(tt.subv_paid_year) != null ? rt('fYear', { sum: money(n(tt.subv_paid_year)) }) : null])],
    [rt('fUtil'), n(tt.subv_util) != null ? pctOf(n(tt.subv_util)) + '%' : null], [rt('paidSheet'), r.paid != null ? money(r.paid) : null], [rt('cdExtra'), n(tt.extra_need) ? money(n(tt.extra_need)) : null]])),
    x.prev || x.services ? pnl(rt('fAsideTitle'), kv([[rt('fPrevWorks'), x.prev ? uah(x.prev) : null], [rt('fServices'), x.services ? uah(x.services) : null]])) : null,
    pnl(null, h('p', { class: 'muted small' }, rt('fStructureHint')))]);
}
// The Treasury's payments by contract: the current works one first, then the rest.
function openTreasuryDrawer(r) {
  const cur = ((primaryWorks(r) || {}).contract || {}).id, list = spContracts(r).sort((a, b) => (b.c.id === cur) - (a.c.id === cur)), L = [rt('cNumber'), rt('cPrice'), rt('fTrPaid'), rt('fTrMaybe')];
  drawer(rt('fTreasuryTitle'), r.code, [
    pnl(null, h('div', { class: 'scroll' }, h('table', { class: 'cd-table' }, h('thead', null, h('tr', null, L.map((x) => h('th', null, x)))), h('tbody', null, list.map((it) => {
      const row = rowFor({ cid: it.c.id }), tt = (row && row.totals) || {}, value = (it.c.value || {}).amount, paid = tt.paid_total || tt.paid || 0;
      return h('tr', null, h('td', { 'data-l': L[0] }, h('button', { type: 'button', class: 'linklike', onclick: () => openMoneyDrawer(r, it.c.id) }, noOf(it.c)), h('small', null, rt(it.c.id === cur ? 'role_works' : it.role === 'works' ? 'cdPrevC' : 'role_' + it.role))),
        h('td', { 'data-l': L[1], class: 'num' }, value ? uah(value) : '—'), h('td', { 'data-l': L[2], class: row ? 'num' : '' }, row ? uah(paid) + (value ? ' (' + Math.round((paid / value) * 100) + '%)' : '') : rt('cNotFollowed')), h('td', { 'data-l': L[3], class: 'num' }, row && tt.maybe ? uah(tt.maybe) : '—'));
    })))), h('p', { class: 'muted small' }, rt('fTreasuryHint'))),
    paymentsCard(r)]);
}

// ---- the journal and the documents ------------------------------------------------------------------

function openEntryDrawer(r) {
  drawer(rt('cdNewEntry'), r.code, [entryForm(r, null, () => { closeSheet(); toast(rt('saved')); softRender(); })]);
}
// The whole journal, with its filters; one's own entries are edited here.
function openJournalDrawer(r0) {
  if (TLF.code !== r0.code) Object.assign(TLF, { code: r0.code, kind: '', target: '' });
  const body = (draw) => {
    const r = freshSp(r0), all = journalOf(r), open = all.filter((x) => x.kind === 'TASK' && !x.done).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9'))), late = open.some((x) => x.due && x.due < today());
    const stream = all.filter((x) => x.kind !== 'TASK' || x.done), shown = stream.filter((x) => (!TLF.kind || x.kind === TLF.kind) && (!TLF.target || x.target === TLF.target)), kinds = [...new Set(stream.map((x) => x.kind))];
    const months = new Map();
    for (const x of shown) { const k = isNoteEntry(x) ? 'none' : String(x.day || '').slice(0, 7) || 'none'; if (!months.has(k)) months.set(k, []); months.get(k).push(x); }
    return [entryForm(r, null, draw),
      open.length ? [h('div', { class: 'w-group' + (late ? ' bad' : '') }, rt('tasks'), h('span', { class: 'count-inline' }, open.length)), h('div', { class: 'w-list' }, open.map((x) => entryRow(r, x, draw)))] : null,
      !stream.length ? null : h('div', { class: 'chips-row', style: 'padding:12px 0 0' },
        kinds.length > 1 ? pills([['', rt('all'), stream.length]].concat(kinds.map((k) => [k, entryKindName(k), stream.filter((x) => x.kind === k).length])), TLF.kind, (v) => { TLF.kind = v; draw(); }) : null,
        select([['', rt('tgAny')]].concat(journalTargets(r)), TLF.target, (e) => { TLF.target = e.target.value; draw(); }, rt('tgLabel'))),
      shown.length ? [...months.entries()].map(([k, xs]) => [h('div', { class: 'w-group' }, k === 'none' ? rt('cdNoDate') : monthName(k), h('span', { class: 'count-inline' }, xs.length)), h('div', { class: 'w-list' }, xs.map((x) => entryRow(r, x, draw)))]) : h('p', { class: 'muted small' }, rt('noLog'))];
  };
  livePanel(rt('cdLog'), r0.code, body);
}
// What is wrong with the publication of acts and amendments, contract by contract.
function openDocAuditDrawer(r) {
  drawer(rt('cdRemarksT'), rt('cdRemarksS'), async () => {
    const d = await spDocs(r), by = new Map();
    for (const a of d.audit) { if (!by.has(a.key_)) by.set(a.key_, []); by.get(a.key_).push(a); }
    return [...by.values()].sort((a, b) => (b[0].main ? 1 : 0) - (a[0].main ? 1 : 0)).map((list) => pnl(rt('cdContractN', { no: '№ ' + (list[0].number_ || '—') }), docAuditBlock(list)));
  });
}
const DOCF = { q: '', kind: '', code: '' };
const DOC_KINDS = ['tender', 'contract', 'change', 'sasu', 'link'];
// All documents by procurement (works, supervision, the engineer, the rest), with a search; the links
// of the team's table, DREAM and the Cabinet's order first.
function openDocsDrawer(r) {
  if (DOCF.code !== r.code) Object.assign(DOCF, { code: r.code, q: '', kind: '' });
  const sv = subvMatch(r), dec = sv ? (SUBV.decrees || []).find((d) => d.nreg === sv.nreg) : null, isUrl = (x) => /^https?:\/\//.test(String(x || ''));
  const links = [spDream(r) ? { kind: 'link', title: 'DREAM ' + spDream(r), url: dreamUrl(spDream(r)) } : null, dec && dec.url ? { kind: 'link', title: dec.title || dec.nreg, url: dec.url } : null]
    .concat((r.tenders || []).flatMap((x) => [isUrl(x.contract_link) ? { kind: 'link', title: rt('dTableContract', { no: x.contract_no || x.name || '' }), url: x.contract_link } : null, isUrl(x.mods_link) ? { kind: 'link', title: rt('dTableMods', { no: x.contract_no || '' }), url: x.mods_link } : null])).filter(Boolean);
  drawer(rt('cdDocs'), r.code, async () => {
    const { byTid } = await spDocs(r), list = h('div'), items = procItems(r).filter((x) => x.tid).sort((a, b) => PROC_ROLES.indexOf(a.role) - PROC_ROLES.indexOf(b.role) || String(b.day || '').localeCompare(String(a.day || '')));
    const draw = () => {
      const words = DOCF.q.toLowerCase().split(/\s+/).filter(Boolean), on = DOCF.kind || words.length;
      const keep = (d) => (!DOCF.kind || d.kind === DOCF.kind) && words.every((w) => (String(d.title || '') + ' ' + (d.typeLabel || '')).toLowerCase().includes(w));
      const part = (title, docs) => { const s = docs.filter(keep).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))); return s.length ? [h('h3', { class: 'cd-sub' }, title + ' · ' + s.length), s.map(docLine)] : null; };
      const out = items.map((it) => {
        const g = byTid[it.tid], head = rt('role_' + it.role) + ' · ' + it.tid;
        if (!g) return on ? null : h('section', null, h('b', null, head), h('p', { class: 'small' }, h('a', { href: pzUrl(it.tid), target: '_blank', rel: 'noopener noreferrer' }, rt('dOpenPz'))));
        const parts = [...g.contracts.values()].flatMap((c) => { const all = [...c.docs.values()]; return [part(rt('dContract', { no: c.c.number || '—', date: c.c.signed ? fdate(c.c.signed) : '' }), all.filter((d) => d.kind === 'contract')), part(rt('dChanges', { no: c.c.number || '—' }), all.filter((d) => d.kind === 'change'))]; })
          .concat([part(rt('dSasu'), sasuDocs(g)), part(rt('dTender'), [...g.docs.values()])]).filter(Boolean);
        return parts.length ? h('section', null, h('b', null, head), parts) : null;
      }).filter(Boolean);
      const gen = part(rt('dGeneral'), links);
      fill(list, gen ? h('section', null, gen) : null, out.length || gen ? out : h('p', { class: 'muted' }, rt('dNoneHere')));
    };
    const q = h('input', { class: 'input cd-q', type: 'search', value: DOCF.q, placeholder: rt('dSearch'), 'aria-label': rt('dSearch'), oninput: () => { DOCF.q = q.value; draw(); } });
    draw();
    return [h('div', { class: 'cd-more' }, pills([['', t('ui.all')]].concat(DOC_KINDS.map((k) => [k, rt('dKind_' + k)])), DOCF.kind, (v) => { DOCF.kind = v; draw(); }), q), list];
  });
}
