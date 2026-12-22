// The sub-project's card: a short header, four tabs, and one pattern for everything on them — a line
// that says one thing and opens the side panel with the rest (src/drawers.js).
//   overview     what needs doing (as on "Today"), the main facts, the team's status, the risks
//   procurement  the works first, then supervision and the other contracts, for information
//   finance      what is paid of the works price, the year's money, the EIB payments one by one
//   work         the journal (entries and changes in one stream) and the documents
'use strict';

const SP_TABS = ['overview', 'procurement', 'finance', 'work'];
// The tabs before v0.78: links to them (bookmarks, contracts' pages) lead to where their content is.
const SP_TAB_OLD = { contracts: 'procurement', docs: 'work' };
function spTabOf(tab) {
  if (tab === 'work#status') return 'overview';
  const k = String(tab || '').split('#')[0], now = SP_TAB_OLD[k] || k;
  return SP_TABS.includes(now) ? now : 'overview';
}
const spHref = (r, tab) => '#/sp/' + encodeURIComponent(r.code) + (tab ? '/' + tab : '');

// ---- the bricks -----------------------------------------------------------------------------------

const nbs = (s) => String(s).replace(/ /g, '\u00a0');
const uah = (x) => (x == null ? '—' : nbs(ni.format(Math.round(x)) + ' ₴'));
const eur = (x) => (x == null ? '—' : nbs(ni.format(Math.round(x)) + ' €'));
const noOf = (c) => (c && c.number ? '№\u00a0' + String(c.number).trim() : rt('cNoNumber'));
const pctW = (p) => Math.max(0, Math.min(100, p || 0)) + '%';
function cdRow(lab, main, sub, open, tone, lead) {
  return h('button', { type: 'button', class: 'cd-row' + (tone ? ' ' + tone : '') + (lead ? ' cd-risk' : ''), onclick: open },
    lead || h('span', { class: 'cd-l' }, lab), h('span', { class: 'cd-m' }, h('b', null, lead ? lab : main), sub ? h('small', null, sub) : null), icon('chevron'));
}
const cdRows = (rows) => h('div', { class: 'cd-rows' }, rows);
const cdCard = (title, side, ...body) => h('section', { class: 'card pad cd-card' }, h('div', { class: 'cd-head' }, h('h2', null, title), side || null), body);
const cdSide = (text) => h('span', { class: 'muted small' }, text);
const cdBar = (text, pct, cls) => h('span', { class: 'cd-bar' }, h('span', null, text), h('span', { class: 'c-bar ' + cls }, h('i', { style: 'width:' + pctW(pct) })), h('span', { class: 'num' }, pct != null ? pct + '%' : '—'));
const cdFold = (text, rows) => (rows.length ? h('details', { class: 'cd-calm' }, h('summary', null, text), cdRows(rows)) : null);
const cdEv = (day, title, sub, open) => h(open ? 'button' : 'div', open ? { type: 'button', class: 'cd-ev', onclick: open } : { class: 'cd-ev' },
  h('span', { class: 'num' }, day), h('span', null, h('b', null, title), sub ? h('small', null, sub) : null));

// ---- the card -------------------------------------------------------------------------------------

function registryCard(code, tab, sub) {
  const r = REG.rows.get(code) || [...REG.rows.values()].find((x) => x.code === code);
  if (!REG.access) return registryPage();
  if (!r) return [backRow('#/'), h('div', { class: 'card empty section' }, REG.rows.size ? t('pz.notFound') : t('ui.loading'))];
  if (REG.entries) { migrateWork(r); migrateNote(r); }
  // The address of one procurement opens its panel over the tab (once: the address goes back to the tab).
  if (spTabOf(tab) === 'procurement' && sub) {
    history.replaceState(null, '', spHref(r, 'procurement'));
    setTimeout(() => openProcDrawer(r, sub));
  }
  tab = spTabOf(tab);
  const body = { overview: overviewTab, procurement: dealsTab, finance: moneyTab, work: journalTab }[tab](r);
  return [h('div', { class: 'cd' }, spHeader(r),
    h('nav', { class: 'section-tabs pills cd-tabs', 'aria-label': rt('nav') }, SP_TABS.map((k) => h('a', { href: spHref(r, k), class: k === tab ? 'on' : '' },
      h('span', { class: 't-full' }, rt('tab_' + k)), h('span', { class: 't-short' }, rt('tabS_' + k))))),
    body)];
}
// The header: back, the actions in one menu, the code with its stage, the name, whose it is.
function spHeader(r) {
  const tt = r.t || {}, pw = primaryWorks(r), sv = subvMatch(r);
  const t0 = (pw && pw.tender) || ((r.pz || {}).tenders || [])[0] || null;
  const go = (url) => () => window.open(url, '_blank', 'noopener');
  const menu = actionMenu(rt('cdActions'), [
    [rt('spRefresh'), () => refreshCard(r), 'refresh'],
    [rt('cdAddEntry'), () => openEntryDrawer(r), 'plus'],
    ...copyItemsFor(r),
    [rt('editPassport'), () => addSpDialog(r), 'edit'],
    !isMine(r) ? [rt('takeOver'), () => takeOver(r), 'check'] : null,
    t0 && t0.tid ? [rt('cdOpenPz'), go(pzUrl(t0.tid)), 'ext'] : null,
    spDream(r) ? [rt('cdOpenDream'), go(dreamUrl(spDream(r))), 'ext'] : null,
    sv && sv.url ? [rt('cdOpenCmu'), go(sv.url), 'ext'] : null,
    [rt('cdDrive'), () => openDriveFolder({}), 'drive'],
  ]);
  return h('header', null,
    h('div', { class: 'cd-bar-top' }, backButton('#/'), menu),
    h('div', { class: 'cd-title' },
      h('div', { class: 'cd-codes' }, h('b', { class: 'cd-code' }, r.code), stageChip(spStage(r))),
      h('h1', null, spShort(r) || r.code),
      h('p', { class: 'muted' }, join([(LANG === 'uk' && t0 && t0.buyer_name) || tt.beneficiary || (t0 && t0.buyer_name), join([tt.programme, tt.batch && 'Batch ' + tt.batch], ', '),
        !isMine(r) ? rt('cdKeptBy', { who: spManager(r) || '—' }) : null]), ' · ',
        h('button', { type: 'button', class: 'linklike', onclick: () => openPassportDrawer(r) }, rt('cdPassport')))));
}
async function refreshCard(r) {
  const wait = toast(rt('cdRefreshing'), { sticky: true });
  try { await refreshSp(r); if (isMine(r)) autoTrack(true, r).catch(() => {}); toast(rt('spRefreshed', { code: r.code })); }
  catch (e) { toast(e.message, { bad: true }); } finally { wait.remove(); }
}

// ---- overview -------------------------------------------------------------------------------------

function overviewTab(r) {
  return [isMine(r) ? mattersBlock(r) : null,
    h('div', { class: 'cd-two' }, cdCard(rt('cdMain'), null, cdRows(mainRows(r))), statusCard(r)),
    risksCard(r), reconcileLine(r)];
}
// The same matters as on "Today", each on its own: what happened, what to do, "Reviewed" with undo.
function mattersBlock(r) {
  const mine = [...REG.rows.values()].filter(isMine);
  const shared = tdCuts([r]).concat(tdPartners(mine)).map((x) => Object.assign({}, x, { r, items: x.items.filter((y) => y.r === r) })).filter((x) => x.items.length);
  const list = tdMatters(r).map((x) => Object.assign({ items: [x] }, x)).concat(shared).filter((x) => x.items.some((y) => !tdHidden(y)));
  const tasks = dueTasks(7).filter((x) => x.code === r.code).map((x) => ({ g: x.due <= today() ? 'now' : 'soon', p: x.due < today() ? 0 : 4.5, items: [], task: x, title: x.text,
    todo: rt(x.due < today() ? 'tdTaskLate' : 'tdTaskDue', { date: fdate(x.due) }) }));
  const all = tasks.concat(list).sort((a, b) => TD_GROUPS.indexOf(a.g) - TD_GROUPS.indexOf(b.g) || a.p - b.p);
  if (!all.length) return h('section', { class: 'cd-todo' }, h('div', { class: 'cd-matter ok' }, h('div', null, h('b', null, rt('cdNoMatters')))));
  return h('section', { class: 'cd-todo' }, all.map((x) => h('div', { class: 'cd-matter' + (x.g === 'now' ? '' : ' warn') },
    h('div', null, h('b', null, x.title), h('span', null, x.task ? null : h('i', null, rt('tdDo') + ' '), x.todo)),
    h('div', { class: 'cd-acts' },
      x.task ? h('button', { class: 'btn btn-sm', type: 'button', onclick: () => (x.task.guarantee ? openGuaranteesDrawer(r) : openJournalDrawer(r)) }, rt('tdOpenTask'))
        : [h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openMatterDrawer(r, x) }, rt('details')),
          h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: () => tdReview(x.items, { st: 'done' }) }, icon('check'), rt('tdReviewed'))]))));
}
// The contract in force (or the tender running for one), its term, what is done and paid, the year's money.
function mainRows(r) {
  const pw = primaryWorks(r), c = pw && pw.contract, tt = r.t || {}, rows = [];
  if (!pw) {
    const n = spCands(r).length;
    rows.push(cdRow(rt('cdWorksC'), rt('cdNoWorks'), n ? rt('cdSimilar', { n }) : null, () => openAddDrawer(r)));
  } else if (pw.mode === 'sheet') {
    const x = pw.sheetRow || {};
    rows.push(cdRow(rt('cdWorksC'), x.contractor || tt.contractor || '—', rt('cdBySheet'), () => openSheetContractDrawer(r)));
  } else if (c) {
    const sup = (c.suppliers || [])[0] || {}, money = () => openMoneyDrawer(r, c.id), term = termOf(r, c);
    rows.push(cdRow(rt('cdWorksC'), sup.name ? orgShort(sup.name) : noOf(c), join([rt('cdNoFrom', { no: noOf(c), date: fdate(c.signed) }), uah((c.value || {}).amount), c.status !== 'active' ? cState(c) : null]), () => openContractDrawer(r, c.id)));
    if (c.end) rows.push(cdRow(rt('cTerm'), fdate(c.end), term.text, () => openTermDrawer(r, c.id), term.tone));
    const row = pw.trackedRow, acts = row && row.acts_pct != null ? Math.round(row.acts_pct) : null;
    rows.push(cdRow(rt('cdProgress'), [cdBar(rt('cdBarW'), pctOf(spStatus(r).pct), 'phys'), cdBar(rt('cdBarA'), acts, 'acts'), cdBar(rt('cdBarP'), paidShare(r), 'paid')], null, money));
  } else {
    const t0 = pw.tender || {}, open = () => openProcDrawer(r, t0.tid), last = bidDay(r, t0), running = /tendering|enquiries/.test(t0.status || '');
    const left = last ? dayDiff(today(), last) : null;
    rows.push(cdRow(rt(pw.mode === 'retender' ? 'kpiRetender' : 'kpiTender'), t0.value ? uah(t0.value.amount) : t0.tid, join([t0.tid, label('pzs.', t0.status)]), open, ['unsuccessful', 'cancelled'].includes(t0.status) ? 'warn' : ''));
    if (running && left != null && left >= 0) rows.push(cdRow(rt('cdBidsTill'), rt('cdTill', { date: fdate(last) }), rt('cdLeftN', { n: left, d: dayWord(left) }), open, left <= 10 ? 'warn' : ''));
    if (pw.prev) {
      const p = pw.prev.c, sup = (p.suppliers || [])[0] || {}, f = contractFacts(r, { c: p, t0: pw.prev.t0, role: 'works' });
      rows.push(cdRow(rt('cdPrevC'), join([sup.name && orgShort(sup.name), cState(p)], ', '), join([noOf(p), uah((p.value || {}).amount), f.paidPct != null ? rt('paidShort', { pct: f.paidPct }) : null]), () => openContractDrawer(r, p.id)));
    }
  }
  rows.push(yearRow(r, rt('cdYear')));
  return rows;
}
// How a contract stands, in one word: Prozorro says "terminated" of one ended early and of one done.
const cState = (c) => rt(c.status === 'active' ? 'cdSt_active' : c.status === 'pending' ? 'cdSt_pending' : isEarlyEnd(c) ? 'cdSt_early' : 'cdSt_done');
// The term of a contract against today: passed with the works not done, soon, or settled.
function termOf(r, c) {
  const left = c.end ? dayDiff(today(), c.end) : null, main = ((primaryWorks(r) || {}).contract || {}).id === c.id, pct = main ? pctOf(spStatus(r).pct) : null;
  if (left == null) return { text: '', tone: '' };
  if (c.status !== 'active') return { text: cState(c), tone: '' };
  const text = left < 0 ? rt('cdPast', { n: -left, d: dayWord(-left) }) : rt('cdLeftN', { n: left, d: dayWord(left) });
  if (pct != null && pct >= 100) return { text: join([text, rt('cdWorksDone')]), tone: '' };
  const m = main ? mrdTermOf(r, c) : null;
  if (m && m > c.end) return { text: join([text, rt('cdMrdTerm', { date: fdate(m) })]), tone: left <= 30 ? 'warn' : '' };
  return { text, tone: left < 0 ? 'bad' : left <= 30 ? 'warn' : '' };
}
// The last whole day bids may come in: as the sync worked it out, else the procurement's deadline.
const bidDay = (r, t0) => { const row = spTracked(r).find((x) => x.tid === t0.tid && x.last_bid_day); return (row && row.last_bid_day) || (t0.deadline ? String(t0.deadline).slice(0, 10) : null); };
// The Cabinet's money for the sub-project this year, by the order's editions.
function subvNow(r) {
  const sv = subvMatch(r);
  if (!sv) return null;
  const am = sv.amounts || {}, eds = ((SUBV.decrees || []).find((d) => d.nreg === sv.nreg) || {}).editions || Object.keys(am).sort();
  const now = am[eds[eds.length - 1]], vals = Object.values(am).map(Number).filter((x) => !isNaN(x));
  let i = eds.length - 1;
  while (i > 0 && Math.abs((am[eds[i]] || 0) - (am[eds[i - 1]] || 0)) < 0.5) i--;
  return { sv, now: now == null ? null : now, max: Math.max(0, ...vals), shared: subvShared(sv), changed: i > 0 ? eds[i] : null, before: i > 0 ? am[eds[i - 1]] : null, ad: sv.name && now != null ? adequacyData(r, now) : null };
}
function yearRow(r, lab) {
  const s = subvNow(r), table = toNum((r.t || {}).subv_year), open = () => openSubvDrawer(r);
  const tableOf = Object.keys(ADEQ_RX).find((k) => ADEQ_RX[k].test(String((r.t || {}).funding || '').trim()));
  const status = (s && s.ad && s.ad.status) || tableOf || null, st = status ? t('fa.st.' + status) : null;
  const tone = status === 'suspended' ? 'bad' : status === 'insufficient' ? 'warn' : '';
  if (!s) return cdRow(lab, table > 0 ? rt('cdByTable', { sum: uah(table) }) : '—', join([rt('fSubvNone'), st]), open, tone);
  if (s.shared) return cdRow(lab, table > 0 ? rt('cdByTable', { sum: uah(table) }) : rt('cdNotSplit'), join([rt('cdShared', { sum: uah((s.now || 0) * 1000) }), st]), open, tone);
  if (s.now == null) return cdRow(lab, rt('cdSubvGone'), rt('cdSubvWas', { sum: uah(s.max * 1000) }), open, 'bad');
  const moved = s.changed ? rt(s.before > s.now ? 'cdCutOn' : 'cdUpOn', { date: edDate(s.changed), sum: uah((s.before || 0) * 1000) }) : null;
  return cdRow(lab, uah(s.now * 1000), join([s.now <= 1 ? rt('cdToken') : st, moved]), open, s.now <= 1 ? 'warn' : tone);
}
// Where the works stand by the team's word; the form is in the side panel.
function statusCard(r) {
  const s = spStatus(r), pct = pctOf(s.pct), has = pct != null || s.comment;
  const btn = h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openStatusDrawer(r) }, rt(has ? 'cdUpdate' : 'cdFill'));
  const card = cdCard(rt('cdStatus'), btn, has ? [
    h('p', { class: 'cd-pct' }, h('b', null, pct != null ? pct + '%' : '—'), ' ', h('span', { class: 'muted' }, join([rt('cdDoneW'), s.upd ? rt('cdUpdOn', { date: fdate(s.upd) }) : null], ', '))),
    s.comment ? h('p', { class: 'cd-text' + (s.comment.length > 420 ? ' cd-clamp' : '') }, s.comment) : null,
    s.comment && s.comment.length > 420 ? h('button', { type: 'button', class: 'linklike small', onclick: () => openStatusDrawer(r) }, rt('cdWhole')) : null,
  ] : h('p', { class: 'muted' }, rt('cdStatusNone')));
  card.id = 'status';
  return card;
}

// ---- the risks ------------------------------------------------------------------------------------

// What the matrix is rated on: the current works contract, or the works tender running for it.
function basisLine(r) {
  const pw = primaryWorks(r);
  if (!pw) return rt('basisNone');
  const c = pw.contract, t0 = pw.tender;
  if (c) return rt('basisContract', { no: c.number ? '№ ' + c.number : '', date: c.signed ? fdate(c.signed) : '', tid: t0 ? t0.tid : '' });
  if (t0) return rt(pw.mode === 'retender' ? 'basisRetender' : 'basisTender', { tid: t0.tid });
  return rt('basisSheet');
}
// One write of ratings: the scores, the sign-off of a lowered 3, the facts; what is no longer so is removed.
function saveScores(r, patch, why) {
  const { scores } = scoresOf(r), risk = allRisk(r) || {}, signoff = r.signoff || {}, notes = r.scoreNotes || {};
  const so = {}, nt = {}, at = new Date().toISOString(), log = [], by = myExpert(), sc = {};
  for (const [k, v] of Object.entries(patch)) {
    if (scores[k] === 3 && (v == null || v < 3)) so[k] = { from: 3, to: v, why: why || '', by, uid: (state.user || {}).uid || '', at };
    else if (v === 3 && signoff[k]) so[k] = cloud.DEL();
    if ((v === 3 || v === 2) && !(notes[k] && notes[k].text) && (risk[k] || []).length) nt[k] = { text: (risk[k] || []).map((x) => x.text).join(' · ').slice(0, 900), by, at, auto: true };
    if ((v == null || v < 2) && notes[k]) nt[k] = cloud.DEL();
    log.push({ k, from: scores[k] == null ? null : scores[k], to: v == null ? null : v, by, at, why: why || '' });
    sc[k] = v == null ? cloud.DEL() : v;
  }
  return cloud.updateRegistry(r.code, { scores: sc, signoff: so, scoreNotes: nt, scoreLog: (r.scoreLog || []).concat(log).slice(-200) });
}
// A lowered 3 waits for another person's word.
const signoffDue = (r, k, score) => { const so = (r.signoff || {})[k]; return so && !so.ok && (score == null || score < 3) ? so : null; };
// The matrix: what asks for attention and what is not rated yet on top, the clean ones folded.
function risksCard(r) {
  const sc = scoresOf(r), { scores, from, conflict, suggested } = sc, risk = allRisk(r) || {}, overall = overallRating(scores);
  const row = (k) => {
    const items = risk[k] || [], score = scores[k], so = signoffDue(r, k, score);
    const lead = h('span', { class: 'score-pick s' + (k === 'rx' ? 0 : score || 0) }, k === 'rx' ? '!' : score != null ? String(score) : '–');
    const sub = [conflict[k] ? h('span', { class: 'bad' }, rt('conflictLine', { sug: conflict[k], score }) + '. ') : null, so ? h('span', { class: 'warn-text' }, rt('cdSignoff') + '. ') : null,
      items.length ? items.map((x) => x.text).join(' · ') : (((r.scoreNotes || {})[k] || {}).text) || rt(score == null ? 'cdUnrated' : 'cdClean')];
    return cdRow(rt(k), null, sub, () => openRiskDrawer(r, k), '', lead);
  };
  const keys = RISK_KEYS.filter((k) => k !== 'rx' || (risk.rx || []).length);
  const calm = keys.filter((k) => scores[k] === 1 && !conflict[k] && !signoffDue(r, k, 1));
  let shown = keys.filter((k) => !calm.includes(k)).sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
  // Before there is anything to rate, eight empty lines say one thing.
  const blank = shown.filter((k) => scores[k] == null && k !== 'rx' && !signoffDue(r, k, null));
  if (blank.length > 4) shown = shown.filter((k) => !blank.includes(k));
  const pending = SCORE_KEYS.filter((k) => suggested[k] != null && (from[k] === 'hint' || conflict[k]) && !(scores[k] === 3 && suggested[k] < 3));
  const n = (x) => (LANG === 'uk' ? plural(x, 'критерій', 'критерії', 'критеріїв') : x === 1 ? 'criterion' : 'criteria');
  const card = cdCard(rt('cdRisks'), h('span', { class: 'muted small', title: rt('overallHint') }, join([overall ? overallText(sc, overall) : null, ratedLine(sc)])),
    shown.length ? cdRows(shown.map(row)) : calm.length ? null : h('p', { class: 'muted' }, rt('cdNothingToRate')),
    blank.length > 4 ? cdFold(rt('cdBlank', { n: blank.length, c: n(blank.length) }), blank.map(row)) : null,
    cdFold(rt(shown.length || blank.length ? 'cdCalm' : 'cdCalmAll', { n: calm.length, c: n(calm.length) }), calm.map(row)),
    pending.length ? h('div', { class: 'cd-more' }, h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: async (e) => {
      e.currentTarget.disabled = true;
      try { await saveScores(r, Object.fromEntries(pending.map((k) => [k, suggested[k]]))); toast(rt('saved')); } catch (err) { toast(err.message, { bad: true }); }
    } }, icon('check'), rt('cdAccept', { n: pending.length, h: LANG === 'uk' ? plural(pending.length, 'підказку', 'підказки', 'підказок') : pending.length === 1 ? 'hint' : 'hints' })), cdSide(rt('cdAcceptHint'))) : null);
  card.id = 'risks';
  return card;
}
// The team's table against the registers, field by field, on the current works contract.
function reconcileRows(r) {
  const tt = r.t || {}, pw = primaryWorks(r), c = pw && pw.contract, row = pw && pw.trackedRow, st = spStage(r);
  const sup = c ? (c.suppliers || [])[0] || {} : null, s = subvNow(r), now = s ? s.now : null, ad = s && s.ad;
  const tableFund = Object.keys(ADEQ_RX).find((k) => ADEQ_RX[k].test(String(tt.funding || '').trim()));
  const near = (a, b, tol) => a == null || b == null || Math.abs(a - b) <= Math.max(1, Math.abs(b) * (tol || 0.005));
  const key = (a) => orgShort(a).toLowerCase().replace(/[^а-яіїєґa-z0-9]/g, '').slice(0, 12), sameName = (a, b) => !a || !b || key(a) === key(b);
  const tablePrice = toNum(tt.contract_sum) > 0 ? toNum(tt.contract_sum) : toNum(tt.contract_value) > 0 ? toNum(tt.contract_value) : null;
  const acts = row && row.acts_pct != null ? Math.round(row.acts_pct) : null, year = toNum(tt.subv_year);
  return [
    [rt('rcStatus'), tt.status || null, rt('stage_' + st.stage), tt.status ? (STAGE_OF_STATUS[tt.status] || tt.status) === st.stage : true, 'Prozorro'],
    [rt('cContractor'), tt.contractor || null, sup ? orgShort(sup.name) : null, sameName(tt.contractor, sup && sup.name), 'Prozorro'],
    [rt('cPrice'), tablePrice != null ? money(tablePrice) : null, c && c.value ? money(c.value.amount) : null, near(tablePrice, c && c.value && c.value.amount), 'Prozorro'],
    [rt('rcEnd'), tt.completion ? fdate(tt.completion) : null, c && c.end ? fdate(c.end) : null, !tt.completion || !c || !c.end || tt.completion === c.end, 'Prozorro'],
    [rt('rcDone'), pctOf(tt.pct) != null ? pctOf(tt.pct) + '%' : null, acts != null ? rt('rcActs', { pct: acts }) : null, pctOf(tt.pct) == null || acts == null || Math.abs(pctOf(tt.pct) - acts) <= 15, rt('rcTreasury')],
    [rt('rcPaid'), r.paid != null ? money(r.paid) : null, row && row.totals ? money(row.totals.paid_total || row.totals.paid || 0) : null, true, rt('rcTreasuryMrd')],
    [rt('subvention'), year > 0 ? money(year) : null, now == null ? null : s.shared ? rt('subvSharedNote', { sum: fmtK(now) }) : money(now * 1000), !(year > 0) || now == null || s.shared || near(year, now * 1000, 0.01), rt('rcCmu')],
    [rt('rcFunding'), tt.funding || null, ad ? t('fa.st.' + ad.status) : null, !tableFund || !ad || tableFund === ad.status, rt('rcCalc')],
  ];
}
const rcDiffs = (rows) => rows.filter((x) => x[1] != null && x[2] != null && !x[3]);
function reconcileLine(r) {
  const diff = rcDiffs(reconcileRows(r)), miss = mrdMissing(r).length;
  return h('section', { class: 'card cd-card cd-solo' }, cdRows([cdRow(rt('cdCheck'), diff.length ? rt('cdDiffs', { list: diff.map((x) => x[0].toLowerCase()).join(', ') }) : rt('cdSame'),
    miss ? rt('cdMissing') : null, () => openReconcileDrawer(r), diff.length || miss ? 'warn' : 'ok')]));
}

// ---- procurements and contracts -------------------------------------------------------------------

const PROC_ROLES = ['works', 'ts', 'csc', 'author', 'design', 'other'];
// What of the possible procurements found by the name is not linked yet.
const spCands = (r) => { const tids = spTids(r); return ((r.pz || {}).cand || []).filter((x) => !tids.includes(x.tid)); };
function dealsTab(r) {
  const works = worksRows(r), n = spCands(r).length, info = infoHints(r), pz = r.pz || {};
  return [mrdMissingNote(r),
    cdCard(rt('role_works'), cdSide(rt('cdWorksSide')), works.length ? cdRows(works) : h('p', { class: 'muted' }, rt('cdNoWorks'))),
    cdCard(rt('cdServices'), cdSide(rt('cdInfoOnly')), serviceRows(r),
      info.length ? h('details', { class: 'cd-calm' }, h('summary', null, rt('addFacts', { n: info.length })), h('ul', { class: 'cd-ul small' }, info.map((x) => h('li', null, h('b', null, rt('role_' + x.role)), '. ', x.text)))) : null,
      h('div', { class: 'cd-more' }, h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openAddDrawer(r) }, icon('plus'), rt('pAdd')),
        cdSide(join([n ? rt('cdSimilar', { n }) : null, pz.at ? rt('updated', { at: ftime(pz.at) }) : rt('never')]))))];
}
// Mindev pays a contract whose procurement is not here: named with its date, to be found and linked.
function mrdMissingNote(r) {
  const ms = mrdMissing(r);
  return ms.length ? h('div', { class: 'cd-matter warn' }, h('div', null, rt('mrdMissing', { list: ms.map((m) => '№ ' + String(m.number).replace(/\s+/g, ' ').trim() + (m.date ? ' ' + rt('mrdFrom', { date: fdate(String(m.date).slice(0, 10)) }) : '')).join('; ') })),
    h('div', { class: 'cd-acts' }, h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: () => openAddDrawer(r) }, rt('cdFind')))) : null;
}
// One procurement in words: bids, days for them, the programme's rules.
function procText(r, it) {
  const { t0, x, tid } = it, T = t0 || {}, X = x || {};
  const v = tenderVerdict(r, x || { kind: { works: 'W', ts: 'TS', csc: 'IC' }[it.role], pz: tid }), srv = serverRules(tid);
  const local = v.k ? v.found.filter((f) => f.st === 'bad' && !f.server) : [], names = local.map((f) => ruleText(f))
    .concat(((srv && srv.bad) || []).filter((k) => !local.some((f) => f.key === k)).map((k) => t('rl.k.' + k)));
  const bids = T.bids != null ? T.bids : X.bidders_n, days = dayDiff(T.date || X.issued, T.deadline || X.opening);
  const facts = [bids != null ? rt('cdBids', { n: bids, w: LANG === 'uk' ? plural(bids, 'пропозиція', 'пропозиції', 'пропозицій') : bids === 1 ? 'bid' : 'bids' }) : null, T.disqualified ? rt('cdRejected', { n: T.disqualified }) : null];
  return { names, sub: join(facts.concat(names.length ? names : [days != null && days >= 0 ? rt('cdBidDays', { n: days, d: dayWord(days) }) : null, v.verdict === 'ok' ? rt('cdRulesOk') : null])) };
}
const procStatus = (it) => (it.t0 ? label('pzs.', it.t0.status) : (it.x && it.x.status) || '');
// The lines of a procurement: a contract each, or the procurement itself where nothing was signed.
function procRows(r, it, lab, labT) {
  const cs = it.t0 ? (it.t0.contracts || []).filter((c) => c.status !== 'cancelled') : [];
  if (!cs.length) return [cdRow(labT || lab, join([it.tid || (it.x && it.x.name), procStatus(it).toLowerCase()], ', '), it.x && it.x.contractor ? join([it.x.contractor, it.x.contract_no && '№ ' + it.x.contract_no, it.x.contract_total != null ? uah(it.x.contract_total) : null]) : procText(r, it).sub, () => openProcDrawer(r, procKey(it, r)))];
  return cs.map((c) => contractRow(r, { c, t0: it.t0, role: it.role }, lab));
}
function contractRow(r, x, lab) {
  const f = contractFacts(r, x), sup = (x.c.suppliers || [])[0] || {};
  return cdRow(lab, join([noOf(x.c), f.value ? uah(f.value) : null]), join([sup.name && orgShort(sup.name), cState(x.c), x.c.status === 'active' && f.end ? rt('cdTo', { date: fdate(f.end) }) : null, f.paidPct != null ? rt('paidShort', { pct: f.paidPct }) : null]), () => openContractDrawer(r, x.c.id));
}
function worksRows(r) {
  const pw = primaryWorks(r), c = pw && pw.contract, t0 = pw && pw.tender, items = procItems(r), out = [];
  const main = t0 && items.find((i) => i.tid === t0.tid);
  if (c) {
    const f = contractFacts(r, { c, t0, role: 'works' }), sup = (c.suppliers || [])[0] || {}, term = termOf(r, c), pr = (f.row && f.row.price) || {};
    out.push(cdRow(rt('stContract'), join([noOf(c), f.value ? uah(f.value) : null]), join([sup.name && orgShort(sup.name), cState(c), c.status === 'active' && c.end ? rt('cdTerm', { date: fdate(c.end), text: term.text }) : null]), () => openContractDrawer(r, c.id)));
    if (c.changes) out.push(cdRow(rt('drChanges'), rt('cdAdds', { n: c.changes, w: LANG === 'uk' ? plural(c.changes, 'додаткова угода', 'додаткові угоди', 'додаткових угод') : c.changes === 1 ? 'amendment' : 'amendments' }),
      join([c.last_change ? rt('cdLastOn', { date: fdate(c.last_change) }) : null, pr.first ? (pr.change_pct ? rt('cdPriceCh', { pct: (pr.change_pct > 0 ? '+' : '') + pr.change_pct }) : rt('cdPriceSame')) : null]), () => openAmendmentsDrawer(r, c.id), pr.change_pct > 15 ? 'warn' : ''));
  } else if (pw && pw.mode === 'sheet') out.push(cdRow(rt('stContract'), (pw.sheetRow || {}).contractor || (r.t || {}).contractor || '—', rt('cdBySheet'), () => openSheetContractDrawer(r)));
  if (main) {
    const p = procText(r, main), run = !c && RUN.includes(t0.status);
    out.push(cdRow(rt(run ? 'cdTenderRun' : 'stepTender'), join([main.tid, !c && t0.value ? uah(t0.value.amount) : null, !c ? procStatus(main).toLowerCase() : null], ', '), p.sub, () => openProcDrawer(r, main.tid), p.names.length ? 'bad' : ''));
    const sa = t0.sasu || {}, cp = t0.complaints || {};
    if (sa.n) out.push(sasuRow(r, t0));
    if (cp.n) out.push(cdRow(rt('cdAmcu'), rt('pAmcu', { n: cp.n, open: cp.open || 0 }), cp.satisfied ? rt('cdAmcuOk', { n: cp.satisfied }) : null, () => openAmcuAndBidsDrawer(r, t0.tid), cp.open || cp.satisfied ? 'warn' : ''));
    // Other contracts of the same procedure (lots, or a new one after the first ended).
    for (const x of (t0.contracts || []).filter((y) => y.status !== 'cancelled' && (!c || y.id !== c.id))) out.push(contractRow(r, { c: x, t0, role: 'works' }, rt(x.status === 'pending' ? 'cdNextC' : 'cdOtherC')));
  }
  if (c && c.status === 'active') out.push(guaranteeRow(r, c));
  const aux = auxWorksOf(r), rest = items.filter((i) => i.role === 'works' && i !== main).sort((a, b) => String(b.day || '').localeCompare(String(a.day || '')))
    .flatMap((i) => procRows(r, i, rt(aux.has(i.tid) ? 'role_aux' : 'cdPrevC'), rt(aux.has(i.tid) ? 'role_aux' : 'cdPrevT')));
  return rest.length > 4 ? out.concat(rest.slice(0, 3), [cdFold(rt('cdMoreN', { n: rest.length - 3 }), rest.slice(3))]) : out.concat(rest);
}
// What the State Audit Service said of the works procurement; the snapshot adds what it demanded.
const SASU_END = /розірв|припин\S* (?:дію |дії )?договор|припин\S* зобов\S* за договор/i;
function sasuRow(r, t0) {
  const row = spTracked(r).find((x) => x.tid === t0.tid), why = ((((row || {}).matrix || {}).why || {}).r7 || []).filter((w) => /^sasu/.test(w));
  const el = cdRow(rt('cdSasu'), why.length ? why.map(udWhy).join(', ') : rt(t0.sasu.violation ? 'h_sasuViolShort' : t0.sasu.active ? 'h_sasuActive' : 'cdSasuClean'), (t0.sasu.ids || []).join(', '), () => openSasuDrawer(r, t0.tid),
    t0.sasu.violation ? (why.includes('sasu_violation_fixed') ? 'warn' : 'bad') : t0.sasu.active ? 'warn' : '');
  if (row && t0.sasu.violation) loadTracked(row.key).then((s) => {
    const m = (s.sasu || []).filter((x) => x.violation).sort((a, b) => String(b.conclusion_date || '').localeCompare(String(a.conclusion_date || '')))[0];
    if (!m) return;
    if (SASU_END.test(m.obligations || '')) fill(el.querySelector('b'), rt('cdSasuEnd'));
    fill(el.querySelector('small'), join([m.conclusion_date ? rt('cdSasuOn', { date: fdate(m.conclusion_date) }) : null, m.appeal ? rt('cdSasuCourt', { date: fdate(m.appeal.date) }) : why.includes('sasu_violation_fixed') ? rt('cdSasuFixed') : null]));
  }).catch(() => {});
  return el;
}
// The guarantees of the works contract, by the team's register.
function guaranteeRow(r, c) {
  const gs = ((r.work || {}).guarantees || []).filter((g) => !g.closed), g = gs.filter((x) => x.until).sort((a, b) => a.until.localeCompare(b.until))[0];
  const row = rowFor({ cid: c.id }), noDoc = row && (row.checks || {}).guarantees === 'bad';
  return cdRow(rt('gTitle'), g ? join([rt('g_' + g.kind), rt('cdTo', { date: fdate(g.until) })], ', ') : gs.length ? rt('g_' + gs[0].kind) : rt('cdGNone'), join([gs.length > 1 ? rt('cdGMore', { n: gs.length }) : null, noDoc ? rt('cGuarNoDoc') : null]),
    () => openGuaranteesDrawer(r), g && g.until <= addDays(today(), 30) ? 'warn' : '');
}
// Supervision, the consulting engineer and the rest: for information, also when nothing was found.
function serviceRows(r) {
  const items = procItems(r), invest = toNum((r.t || {}).invest_eur), rows = [], extra = [];
  for (const role of PROC_ROLES.slice(1)) {
    const list = items.filter((i) => i.role === role).sort((a, b) => String(b.day || '').localeCompare(String(a.day || ''))).flatMap((i) => procRows(r, i, rt('role_' + role)));
    if (role === 'other') { extra.push(...list); continue; }
    rows.push(...list);
    if (list.length || !MRD_KINDS[role]) continue;
    const paid = mrdPaysOf(r, role, null).filter((x) => x.paid).reduce((a, x) => a + (x.eib || 0) + (x.local || 0), 0), spare = role === 'csc' && invest && invest < 3e6 && !paid;
    rows.push(cdRow(rt('role_' + role), rt(spare ? 'cdNotNeeded' : 'cdNoContract'), spare ? rt('cdCscSmall') : paid ? rt('cdMrdPaid', { sum: uah(paid) }) : null, () => openServiceDrawer(r, role), paid ? 'warn' : ''));
  }
  return [cdRows(extra.length > 2 ? rows : rows.concat(extra)), extra.length > 2 ? cdFold(rt('cdOther', { n: extra.length }), extra) : null];
}

// ---- money ----------------------------------------------------------------------------------------

// The works price and what is paid of it: the current works contract's own payments by Mindev's
// register (loan and local); an ended contract's and the services' apart; without the register, the table's.
function moneyOf(r) {
  const tt = r.t || {}, f = mrdFacts(r), m = mainContract(r), key = (x) => [x.kind, x.received, x.paid, x.eib, x.local].join('|');
  const sum = (list, k) => list.filter((x) => x.paid).reduce((a, x) => a + (x[k] || 0), 0), both = (list) => sum(list, 'eib') + sum(list, 'local');
  const own = f ? mrdPaysOf(r, 'works', m && m.c) : [], mine = new Set(own.map(key));
  const prev = f ? mrdPaysOf(r, 'works', null).filter((x) => !mine.has(key(x))) : [], services = f ? mrdPaysOf(r, 'ts', null).concat(mrdPaysOf(r, 'csc', null)) : [];
  const price = (m ? (m.c.value || {}).amount : null) || (f && f.value) || toNum(tt.contract_value) || toNum(tt.contract_sum) || null;
  const eib = f ? sum(own, 'eib') : null, local = f ? sum(own, 'local') : null;
  return { f, m, price, eib, local, paid: f ? eib + local : toNum(r.paid), prev: both(prev), services: both(services) };
}
const MPF = { code: '', kind: '' };
function moneyTab(r) {
  const tt = r.t || {}, x = moneyOf(r), { price, paid } = x, c = x.m && x.m.c, row = c ? rowFor({ cid: c.id }) : null, invest = toNum(tt.invest_eur), eibEur = toNum(tt.eib_eur);
  const seg = (v, cls) => (price && v ? h('i', { class: cls, style: 'width:' + Math.max(0.5, Math.min(100, (v / price) * 100)) + '%' }) : null);
  const leg = (cls, text) => h('span', null, h('i', { class: cls }), text);
  const left = price && paid != null ? Math.max(0, price - paid) : null, rows = [];
  if (c) rows.push(cdRow(rt('cdActsPays'), row ? join([row.acts_pct != null ? rt('cdActsPct', { pct: Math.round(row.acts_pct) }) : null, row.paid_pct != null ? rt('cdPaidPct', { pct: Math.round(row.paid_pct) }) : null], ', ') || '—' : rt('cNotFollowed'),
    row && (row.totals || {}).overdue > 0 ? rt('cdOverdue', { sum: uah(row.totals.overdue) }) : null, () => openMoneyDrawer(r, c.id)));
  rows.push(yearRow(r, rt('subvention')));
  rows.push(cdRow(rt('fCost'), invest != null ? eur(invest) : '—', eibEur != null ? rt('fEibShare', { sum: eur(eibEur), pct: invest ? Math.round((eibEur / invest) * 100) : '—' }) : null, () => openCostDrawer(r)));
  if (spContracts(r).length) rows.push(cdRow(rt('cdTreasury'), rt('cdTreasuryN', { n: spContracts(r).length }), rt('cdTreasurySub'), () => openTreasuryDrawer(r)));
  return [price || paid ? cdCard(rt('cdPaidWorks'), null,
    h('p', { class: 'cd-sum' }, h('b', null, uah(paid || 0)), ' ', h('span', { class: 'muted' }, price ? rt('cdPaidOf', { sum: uah(price), pct: Math.round(((paid || 0) / price) * 100) }) : rt('cdPaidW'))),
    price ? h('div', { class: 'f-bar' }, x.f ? [seg(x.eib, 'eib'), seg(x.local, 'local')] : seg(paid, 'eib')) : null,
    h('div', { class: 'f-legend' }, x.f ? [leg('eib', rt('fLegEib', { sum: uah(x.eib) })), leg('local', rt('fLegLocal', { sum: uah(x.local) }))] : leg('eib', rt('cdFromTable')), left != null ? leg('left', rt('fLegLeft', { sum: uah(left) })) : null)) : null,
  h('section', { class: 'card cd-card cd-solo' }, cdRows(rows)), eibPaysCard(r)];
}
// The EIB payments of the sub-project by Mindev's register, the newest first; the queue in words.
function eibPaysCard(r) {
  if (MPF.code !== r.code) Object.assign(MPF, { code: r.code, kind: '', all: false });
  const f = mrdFacts(r), box = h('div');
  if (!f) {
    const last = mrdLastUpload(), file = h('input', { type: 'file', accept: '.xlsx', hidden: true, onchange: () => file.files[0] && importMrd(file.files[0]) });
    return cdCard(rt('cdEibPays'), null, h('p', { class: 'muted' }, last ? rt('cdMrdNoRows', { date: fdate(String(last.at).slice(0, 10)) }) : rt('mrdNone')),
      last ? null : h('div', { class: 'cd-more' }, h('button', { class: 'btn btn-sm', type: 'button', onclick: () => file.click() }, icon('upload'), rt('mrdUpload')), file));
  }
  const pays = mrdPayments(r.mrd).slice().sort((a, b) => String(b.paid || b.received || '9').localeCompare(String(a.paid || a.received || '9'))), kinds = [...new Set(pays.map((x) => x.kind))];
  const side = h('span');
  const draw = () => {
    const list = pays.filter((x) => !MPF.kind || x.kind === MPF.kind), shown = MPF.all ? list : list.slice(0, 12), L = [rt('mrdPaidOn'), rt('mrdWhat'), rt('mrdEibCol'), rt('mrdLocalCol'), rt('cdBasis')];
    fill(side, kinds.length > 1 ? pills([['', rt('all')]].concat(kinds.map((k) => [k, rt('cdK_' + k)])), MPF.kind, (v) => { MPF.kind = v; draw(); }) : null);
    fill(box, h('div', { class: 'scroll' }, h('table', { class: 'cd-table' }, h('thead', null, h('tr', null, L.map((x) => h('th', null, x)))),
      h('tbody', null, shown.map((x) => {
        const d = f.lag(x), wait = !x.paid && x.received ? dayDiff(x.received, f.asOf) : null;
        return h('tr', null, h('td', { 'data-l': L[0], class: 'num' }, x.paid ? fdate(x.paid) : h('span', { class: 'warn-text' }, wait != null && wait <= 180 ? rt('mrdWait', { n: wait }) : rt('cdNotPaid')), d > 30 ? h('small', { class: 'bad' }, rt('cdSlow', { n: d, d: dayWord(d) })) : null),
          h('td', { 'data-l': L[1] }, rt('cdK_' + x.kind)), h('td', { 'data-l': L[2], class: 'num' }, uah(x.eib)), h('td', { 'data-l': L[3], class: 'num' }, x.local ? uah(x.local) : '—'),
          h('td', { 'data-l': L[4] }, join([x.note, x.comment && x.comment !== 'опрацьовано' ? x.comment : null]) || '—'));
      })))),
    list.length > shown.length ? h('div', { class: 'cd-more' }, h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { MPF.all = true; draw(); } }, rt('showAll', { n: list.length }))) : null);
  };
  if (pays.length) draw();
  const med = f.year.length ? rt('cdMedian', { n: median(f.year.map(f.lag)), d: dayWord(median(f.year.map(f.lag))) }) : null;
  return cdCard(rt('cdEibPays'), pays.length ? side : null, pays.length ? box : null, h('p', { class: 'muted small cd-note' },
    [f.waiting.length ? rt('cdQueue', { n: f.waiting.length, days: Math.max(...f.waiting.map((x) => x.days)) }) : rt('cdNoQueue'), f.afterTerm.length ? rt('cdAfterTerm', { n: f.afterTerm.length, date: fdate(f.term) }) : null, med, rt('cdMrdDate', { date: fdate(f.asOf) })].filter(Boolean).join(' ')));
}

// ---- the journal and the documents ----------------------------------------------------------------

function journalTab(r) { return h('div', { class: 'cd-two' }, journalCard(r), docsBlock(r)); }
const LOG_SHORT = 8, LOG_DAYS = 90;
const entryKindName = (k) => (k === 'COMMENT' ? rt('kComment') : k === 'TASK' ? rt('kTask') : k === 'CHANGE' ? rt('kChange') : kindLabel(k).split(' — ')[0]);
// Open tasks, then one stream of the team's entries and the changes of the last three months.
function journalCard(r) {
  const box = h('div');
  const draw = () => {
    const all = journalOf(r), open = all.filter((x) => x.kind === 'TASK' && !x.done).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
    const day = (x) => (isNoteEntry(x) ? '' : String(x.day || (x.at instanceof Date ? x.at.toISOString() : x.at) || '').slice(0, 10));
    const stream = all.filter((x) => x.kind !== 'TASK' || x.done).map((x) => ({ at: day(x), title: x.text || '—', sub: join([x.kind === 'CHANGE' ? null : entryKindName(x.kind), x.who]), open: () => openJournalDrawer(r), noDay: isNoteEntry(x) }))
      .concat(spSignalItems(r, addDays(today(), -LOG_DAYS)).filter((x) => x.src !== 'pz').map((x) => ({ at: x.at, title: x.title, sub: join([x.text, x.who]).slice(0, 180), open: x.href && /^#\/tracked/.test(x.href) ? () => { location.hash = x.href; } : null })))
      .sort((a, b) => b.at.localeCompare(a.at));
    const visits = all.filter((x) => x.kind === 'VISIT' && x.day).map((x) => x.day).sort(), need = visitsNeeded(r);
    fill(box, open.length ? h('div', { class: 'w-list cd-tasks' }, open.map((x) => entryRow(r, x, draw))) : null,
      stream.length ? h('div', null, stream.slice(0, LOG_SHORT).map((x) => cdEv(x.noDay ? rt('cdNoDate') : fdate(x.at), x.title, x.sub, x.open))) : h('p', { class: 'muted' }, rt('noLog')),
      h('div', { class: 'cd-more' }, h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openJournalDrawer(r) }, rt('cdAllLog')),
        cdSide(join([rt('cdVisits', { n: visits.length, need }), visits.length ? rt('wLastVisit', { date: fdate(visits[visits.length - 1]) }) : null]))));
  };
  draw();
  return cdCard(rt('cdLog'), h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: () => openEntryDrawer(r) }, icon('plus'), rt('cdAddLog')), box);
}
// The documents: the works' newest by kind, what is wrong with their publication, all of them in the panel.
function docsBlock(r) {
  const box = h('div', null, h('p', { class: 'muted' }, t('ui.loading'))), side = h('span', { class: 'muted small' });
  spDocs(r).then((d) => {
    const pw = primaryWorks(r), g = pw && pw.tender ? d.byTid[pw.tender.tid] : null, main = pw && pw.contract;
    fill(side, d.total ? rt('cdFilesN', { n: d.total }) : '');
    const newest = (a) => a.slice().sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
    const cd = g ? newest([...g.contracts.values()].filter((x) => !main || x.c.id === main.id).flatMap((x) => [...x.docs.values()])) : [], tn = g ? newest([...g.docs.values()]) : [], sa = g ? newest(sasuDocs(g)) : [];
    const part = (title, list, n) => (list.length ? [h('h3', { class: 'cd-sub' }, title + ' · ' + list.length), list.slice(0, n).map(docLine)] : null);
    const late = d.audit.filter((x) => x.main), hid = late.filter((x) => x.issue === 'unpublished').length, slow = late.filter((x) => x.issue === 'published_late').length;
    fill(box, hid || slow ? cdRows([cdRow(rt('cdRemarks'), hid ? rt('cdHidN', { n: hid }) : rt('cdSlowN', { n: slow }), hid && slow ? rt('cdSlowN', { n: slow }) : null, () => openDocAuditDrawer(r), hid ? 'warn' : '')]) : null,
      part(rt('cdDocsC'), cd, 4), part(rt('dSasu'), sa, 2), part(rt('stepTender'), tn, 3),
      !cd.length && !tn.length ? h('p', { class: 'muted' }, rt('cdNoDocs')) : null,
      h('div', { class: 'cd-more' }, h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openDocsDrawer(r) }, rt(d.total ? 'cdAllDocs' : 'cdDocLinks', { n: d.total }))));
  }).catch((e) => fill(box, h('p', { class: 'bad' }, e.message)));
  const card = cdCard(rt('cdDocs'), side, box);
  card.id = 'docs';
  return card;
}
const docLine = (d) => h('a', { class: 'cd-doc', href: d.url, target: '_blank', rel: 'noopener noreferrer' }, icon('file'), h('span', null, d.title || '—'), h('span', { class: 'num faint' }, d.date ? fdate(String(d.date).slice(0, 10)) : ''));
const sasuDocs = (g) => [...g.sasu.values()].flatMap((m) => (m.docs || []).map((d) => Object.assign({ kind: 'sasu', typeLabel: rt('dSasuOf_' + (d.of || 'post')) + ' · ' + m.id }, d))
  .concat(m.conclusion_pdf ? [{ kind: 'sasu', id: m.id + ':pdf', title: rt('dSasuConclusion', { id: m.id }), typeLabel: rt('dSasuPdf'), url: m.conclusion_pdf, date: m.conclusion_published || m.conclusion_date }] : []));
// Every document the monitor holds for the sub-project, by procurement, each file once.
async function spDocs(r) {
  const tids = new Set(spTids(r)), main = mainWorksTids(r);
  const rows = ((state.trackedIndex || {}).items || []).filter((y) => tids.has(y.tid) && onTeamList(y.key));
  const snaps = await Promise.all(rows.map((y) => loadTracked(y.key).then((s) => ({ y, s })).catch(() => null)));
  const byTid = {}, audit = [];
  for (const { y, s } of snaps.filter(Boolean)) {
    const g = byTid[y.tid] = byTid[y.tid] || { docs: new Map(), contracts: new Map(), sasu: new Map() };
    for (const d of ((s.tender || {}).docs || [])) g.docs.set(d.id || d.url, Object.assign({ kind: 'tender' }, d));
    if (s.contract && s.contract.id) {
      const c = g.contracts.get(s.contract.id) || { c: s.contract, docs: new Map() };
      for (const d of s.contract.docs || []) c.docs.set(d.id || d.url, Object.assign({ kind: isChangeDoc(d) ? 'change' : 'contract' }, d));
      g.contracts.set(s.contract.id, c);
    }
    for (const m of s.sasu || []) g.sasu.set(m.id, m);
    for (const a of s.doc_audit || []) audit.push(Object.assign({ main: main.has(y.tid), number_: y.number, key_: y.key }, a));
  }
  const total = Object.values(byTid).reduce((n, g) => n + g.docs.size + sasuDocs(g).length + [...g.contracts.values()].reduce((a, c) => a + c.docs.size, 0), 0);
  return { byTid, audit, total };
}
const monthName = (ym) => { try { return new Date(ym + '-15').toLocaleDateString(LANG === 'en' ? 'en-GB' : 'uk-UA', { month: 'long', year: 'numeric' }); } catch (e) { return ym; } };
