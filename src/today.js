// "Today": the one screen of what needs doing in one's own sub-projects.
'use strict';

// ---- matters --------------------------------------------------------------------------------------
//
// A matter is a state that asks for an action (the works' term passed, an advance not covered by acts,
// a rule the running tender breaks), not an event: it stays until the state is gone or the expert says
// "Reviewed". Only the user's own sub-projects, and only the main works, as for the risks. Its id holds
// the facts it rests on (the end date, the contract): when they change, it is a new matter.
// One line per sub-project, the weightiest matter first, the others inside; what has one cause for
// several sub-projects (a cut of the subvention, one contractor) is one line for all of them.
const TD_GROUPS = ['now', 'soon', 'check'];
const TD_SOON = 30, TD_CUT = 60, TD_NEWS = 30, TD_WAIT = 15;
const TDF = { tab: 'todo', days: 30, open: new Set() };

// Sums at a glance: millions, or whole hryvnias.
const mln = (x) => (x == null ? '—' : x >= 1e6 ? rt('tdMln', { n: nf2(x / 1e6) }) : ni.format(Math.round(x)) + ' ₴');
const nf2 = (x) => new Intl.NumberFormat(LANG === 'uk' ? 'uk-UA' : 'en-GB', { maximumFractionDigits: 2 }).format(x);
// A sub-project's name without its address: "Капітальний ремонт … школи № 61".
function spShort(r) {
  const s = String((r.t || {}).name_uk || (r.t || {}).name_uk_mt || (r.t || {}).name_en || '').replace(/\s+/g, ' ').trim();
  const cut = s.replace(/^[«"“]\s*(?=[^»"”]*,)/, '').split(/,?\s+(?:розташован\S*|що розташован\S*|за адресою|located|at the address)(?=[\s:,]|$)/i)[0].replace(/[\s,:;–-]+$/, '');
  const name = cut.length >= 12 ? cut : s;
  return name.charAt(0).toUpperCase() + name.slice(1);
}
const contractLine = (c) => join([c.number && '№ ' + String(c.number).trim(), c.value && mln(c.value.amount), ((c.suppliers || [])[0] || {}).name && orgShort(c.suppliers[0].name)], ', ');

function tdMatters(r) {
  const out = [], base = '#/sp/' + encodeURIComponent(r.code);
  const add = (g, p, id, title, todo, more, href) => out.push({ r, g, p, id: r.code + '|' + id, title, todo, more: (more || []).filter(Boolean), href: href || base });
  const pw = primaryWorks(r), st = spStage(r), c = pw && pw.contract, tid = pw && pw.tender && pw.tender.tid;
  const rows = spTracked(r), works = mainWorksTids(r);
  const row = pw && (pw.trackedRow || rows.find((x) => x.tid === tid));
  const contract = c ? rt('tdContract', { c: contractLine(c) }) : null;
  const done = st.pct != null ? rt('tdDone', { pct: st.pct }) : null;
  const lastAdd = c && c.last_change && c.changes ? rt('tdLastAdd', { n: c.changes, date: fdate(c.last_change) }) : null;
  const why = Object.values(((row || {}).matrix || {}).why || {}).flat().map(String);

  // The works' term: passed, or passing within a month with the works not done. Where Mindev's register
  // has a later term for this very contract, the two are to be reconciled, not the works called late.
  const mrd = mrdFacts(r), mc = c && mrd ? ((r.mrd || {}).contracts || []).find((x) => x.role === 'works' && x.date === c.signed && x.term) : null;
  if (mc && st.end && mc.term > st.end && st.end <= addDays(today(), TD_SOON) && (st.pct == null || st.pct < 100)) {
    add('check', 5.5, 'terms|' + st.end + '|' + mc.term, rt('tdTerms', { a: fdate(st.end), b: fdate(mc.term) }), rt('tdTermsDo'),
      [rt('tdTermsPz', { date: fdate(st.end) }), rt('tdTermsMrd', { date: fdate(mc.term), at: fdate(mrd.asOf) }), lastAdd, done, contract]);
  } else if (st.late) add('now', 1, 'late|' + st.end, rt(st.pct != null ? 'tdLate' : 'tdLate0', { n: st.late, d: dayWord(st.late), pct: st.pct }), rt('tdLateDo'), [rt('tdEnd', { date: fdate(st.end) }), lastAdd, contract]);
  else if (st.end && st.end <= addDays(today(), TD_SOON) && (st.pct == null || st.pct < 100) && ['contract', 'works', 'suspended'].includes(st.stage)) {
    const n = dayDiff(today(), st.end);
    add('soon', 5, 'end|' + st.end, rt(st.pct != null ? 'tdEnds' : 'tdEnds0', { date: fdate(st.end), n, d: dayWord(n), pct: st.pct }), rt('tdEndsDo'), [contract]);
  }
  // Money without acts: an advance past its term; a works contract that ended with more paid than done.
  for (const x of rows.filter((y) => works.has(y.tid))) {
    const no = '№ ' + (x.number || '—').trim();
    // Acts the payments name and the portal does not have: the money was paid by acts, they are unpublished.
    const hid = (x.signals || []).filter((s) => s.type === 'doc_unpublished' && (s.params || {}).kind === 'act').map((s) => s.params);
    const hidL = hid.length ? rt('tdActsNamed', { list: hid.map((v) => '№ ' + v.number + ' (' + fdate(v.date) + ')').join(', ') }) : null;
    for (const s of x.signals || []) {
      const v = s.params || {};
      if (s.type === 'advance_not_closed') add('now', 2, 'adv|' + x.key + '|' + (v.deadline || ''), rt('tdAdv', { sum: mln(v.unclosed || v.amount), date: fdate(v.deadline) }), rt('tdAdvDo'), [rt('tdAdvPaid', { date: fdate(v.date), no }), hidL, st.stage === 'suspended' ? rt('tdSuspended') : null, done], '#/tracked/' + x.key);
      else if (s.type === 'paid_over_acts' && hid.length) {
        if (['terminated', 'complete'].includes(x.status)) add('check', 6.5, 'hid|' + x.key + '|' + hid.map((q) => q.number).join(), rt('tdHid', { sum: mln(v.paid - v.acts), no }), rt('tdHidDo'), [rt('tdHidPaid', { paid: mln(v.paid), acts: mln(v.acts) }), hidL], '#/tracked/' + x.key);
      } else if (s.type === 'paid_over_acts' && ['terminated', 'complete'].includes(x.status)) add('now', 3, 'over|' + x.key, rt('tdOver', { paid: mln(v.paid), acts: mln(v.acts) }), rt('tdOverDo'), [rt('tdOverC', { no, date: fdate(x.signed) })], '#/tracked/' + x.key);
    }
  }
  if (row) {
    const who = c ? contractLine(c) : row.supplier_name ? orgShort(row.supplier_name) : '';
    // The contractor's standing: only what is serious (a young company is a risk, not a matter).
    if ((row.alerts || []).includes('legal')) {
      const kinds = [...new Set(why.filter((w) => /^legal_/.test(w) && w !== 'legal_young').map((w) => w.slice(6)))];
      // Decisions of the AMCU all made after the signing did not bar the firm from this tender.
      const days = row.amcu_days || [], after = kinds.join() === 'amcu_rigging' && days.length && row.signed && days[0] > row.signed;
      const list = days.length ? rt('tdAmcuDays', { list: days.map(fdate).join(', ') }) : null;
      if (after) add('check', 8.5, 'legal|' + row.key + '|' + days.join(), rt('tdAmcuAfter'), rt('tdAmcuAfterDo'), [list, rt('tdSigned', { date: fdate(row.signed) }), who && rt('tdContract', { c: who })], '#/tracked/' + row.key);
      else if (kinds.length) add('now', 4, 'legal|' + row.key + '|' + kinds.join(), rt('tdLegal', { what: kinds.map((k) => t('lg.f.' + k)).join(', ') }), rt(kinds.includes('amcu_rigging') ? 'tdAmcuDo' : 'tdLegalDo'), [list, who && rt('tdContract', { c: who })], '#/tracked/' + row.key);
    }
    // The programme's rules, those that can still be put right: any while the tender runs, the
    // consulting engineer while the contract is in force.
    const running = !c && pw.tender && RUN.includes(pw.tender.status);
    const bad = ((row.rules || {}).strict ? (row.rules.bad || []) : []).filter((k) => running || (k === 'csc_present' && c && c.status === 'active'));
    if (bad.length) add(running ? 'now' : 'check', running ? 3.5 : 6, 'rule|' + tid + '|' + bad.join(), rt(running ? 'tdRuleRun' : 'tdRule', { what: bad.map((k) => t('rl.k.' + k)).join(', ') }), rt(running ? 'tdRuleRunDo' : bad.includes('csc_present') ? 'tdCscDo' : 'tdRuleDo'),
      [running ? rt('tdTender', { tid, date: fdate(row.last_bid_day || pw.tender.deadline) }) : contract], '#/tracked/' + row.key);
    for (const s of row.signals || []) {
      if (s.severity !== 'high' || s.base || s.type === 'advance_not_closed' || String(s.since || '') < addDays(today(), -TD_CUT)) continue;
      add('check', 8, 'sig|' + s.type + '|' + row.key, signalTitle(s), rt('tdSigDo'), [signalText(s)], '#/tracked/' + row.key);
    }
    for (const e of row.events || []) {
      if (!['sasu', 'complaint', 'collusion'].includes(e.type) || sgDate(e.at) < addDays(today(), -TD_NEWS)) continue;
      add('check', 7, e.type + '|' + (e.id || e.kind || sgDate(e.at)) + '|' + row.key, eventText(e), rt('tdEvDo'), [fdate(sgDate(e.at))], '#/tracked/' + row.key);
    }
  }
  // The main tender failed and no new one runs.
  const last = ((r.pz || {}).tenders || []).filter((x) => works.has(x.tid)).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
  if (last && !c && ['unsuccessful', 'cancelled'].includes(last.status)) {
    // The day it failed, or for one not followed the day the bids closed.
    const e = rows.filter((x) => x.tid === last.tid).flatMap((x) => x.events || []).find((x) => x.type === 'tender_status' && x.new === last.status);
    const day = e ? sgDate(e.at) : last.deadline;
    if (day && day >= addDays(today(), -TD_NEWS)) add('check', 7, 'fail|' + last.tid, rt('tdFail'), rt('tdFailDo'), [last.tid], base + '/procurement');
  }
  // EIB payments the register shows as waiting.
  const f = mrd, wait = f ? f.waiting.filter((x) => x.days > TD_WAIT) : [];
  if (wait.length) add('check', 9, 'wait|' + wait.map((x) => x.received).sort().join(), rt('tdWait', { sum: mln(wait.reduce((a, x) => a + (x.eib || 0) + (x.local || 0), 0)), n: Math.max(...wait.map((x) => x.days)), date: fdate(f.asOf) }), rt('tdWaitDo'),
    [rt('tdWaitAt', { date: fdate(f.asOf) }), ...wait.map((x) => join([rt('mrdK_' + x.kind), money((x.eib || 0) + (x.local || 0)), x.comment]))], base + '/finance');
  return out;
}
const dayWord = (n) => (LANG === 'uk' ? plural(n, 'день', 'дні', 'днів') : n === 1 ? 'day' : 'days');
const spWord = (n) => (LANG === 'uk' ? plural(n, 'субпроєкт', 'субпроєкти', 'субпроєктів') : n === 1 ? 'sub-project' : 'sub-projects');

// The subvention cut by the government's latest change, within two months of the edition: one matter
// per sub-project, one line per order.
function tdCuts(mine) {
  const by = new Map();
  for (const r of mine) {
    const sv = subvMatch(r);
    if (!sv) continue;
    const am = sv.amounts || {}, eds = Object.keys(am).sort();
    let i = eds.length - 1;
    while (i > 0 && Math.abs(am[eds[i]] - am[eds[i - 1]]) < 0.5) i--;
    if (i < 1 || am[eds[i]] > am[eds[i - 1]] || sgDate(eds[i]) < addDays(today(), -TD_CUT)) continue;
    const k = sv.nreg + '|' + eds[i];
    if (!by.has(k)) by.set(k, { ed: eds[i], nreg: sv.nreg, parts: new Map(), items: [] });
    const g = by.get(k), pk = subvShared(sv) ? sv.budget : r.code;
    g.items.push({ r, id: r.code + '|cut|' + k });
    if (!g.parts.has(pk)) g.parts.set(pk, { shared: subvShared(sv), budget: sv.budget, from: am[eds[i - 1]], to: am[eds[i]], rs: [] });
    g.parts.get(pk).rs.push(r);
  }
  return [...by.values()].map((g) => {
    const parts = [...g.parts.values()].sort((a, b) => (b.from - b.to) - (a.from - a.to));
    return { g: 'check', p: 10, key: 'cut|' + g.nreg + '|' + g.ed, items: g.items, head: g.items.length + ' ' + spWord(g.items.length), sub: '№ ' + g.nreg,
      title: rt('tdCut', { date: edDate(g.ed) }), todo: rt('tdCutDo'), more: parts.some((x) => x.shared) ? [rt('tdCutShared')] : [],
      table: parts.map((x) => ({ name: x.shared ? x.budget : spShort(x.rs[0]), rs: x.rs, val: fmtThousands(x.from) + ' → ' + fmtThousands(x.to) })) };
  });
}
const fmtThousands = (k) => (k >= 1000 ? rt('tdMln', { n: nf2(k / 1000) }) : rt('tdThs', { n: ni.format(k) }));

// One contractor winning again: a new award (or a contract of the last month) to a firm that already
// has two or more main contracts among one's sub-projects.
function tdPartners(mine) {
  const own = mine.map((r) => ({ r, m: mainContract(r) })).filter((x) => x.m && x.m.c.status === 'active');
  const code = (c) => ((c.suppliers || [])[0] || {}).code;
  const out = [];
  for (const r of mine) {
    const pw = primaryWorks(r), t0 = pw && pw.tender;
    const c = pw && (pw.contract || ((t0 && t0.contracts) || []).find((x) => x.status === 'pending'));
    if (!c || !code(c) || !(c.status === 'pending' || (c.status === 'active' && String(c.signed || '') >= addDays(today(), -TD_NEWS)))) continue;
    const others = own.filter((x) => x.r !== r && code(x.m.c) === code(c));
    if (others.length < 2) continue;
    const sum = others.reduce((a, x) => a + ((x.m.c.value || {}).amount || 0), 0);
    const young = others.some((x) => { const w = spTracked(x.r).find((y) => y.tid === x.m.t0.tid); return w && Object.values((w.matrix || {}).why || {}).flat().includes('legal_young'); });
    const pend = c.status === 'pending';
    out.push({ g: 'check', p: 11, key: 'firm|' + code(c) + '|' + r.code, items: [{ r, id: r.code + '|firm|' + code(c) + '|' + (t0 || {}).tid }], head: orgShort(c.suppliers[0].name), sub: (others.length + 1) + ' ' + spWord(others.length + 1),
      title: rt(pend ? 'tdFirmPend' : 'tdFirm', { n: others.length, c: LANG === 'uk' ? plural(others.length, 'договір', 'договори', 'договорів') : 'contracts', sum: mln(sum) }), todo: rt(pend ? 'tdFirmPendDo' : 'tdFirmDo'),
      more: young ? [rt('tdFirmYoung')] : [],
      table: others.map((x) => ({ name: spShort(x.r), rs: [x.r], val: mln((x.m.c.value || {}).amount) })).concat({ name: spShort(r) + ' (' + rt(pend ? 'tdFirmWait' : 'tdFirmNew') + ')', rs: [r], val: mln((c.value || {}).amount) }) });
  }
  return out;
}

// What the expert did with a matter: registry/{code}.sigState, by a short key of its id.
const sgKey = (id) => { let h = 0x811c9dc5; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193); } return 's' + (h >>> 0).toString(36); };
const tdMark = (x) => (x.r.sigState || {})[sgKey(x.id)] || null;
const tdHidden = (x) => { const m = tdMark(x); return !!m && (m.st === 'done' || (m.st === 'later' && m.until > today())); };
async function tdSet(items, patch) {
  const by = new Map();
  for (const x of items) by.set(x.r, (by.get(x.r) || []).concat(x));
  try {
    for (const [r, list] of by) {
      const local = Object.assign({}, r.sigState), write = {};
      for (const x of list) { const k = sgKey(x.id); if (patch) local[k] = write[k] = patch; else { delete local[k]; write[k] = cloud.DEL(); } }
      await cloud.updateRegistry(r.code, { sigState: write });
      (REG.rows.get(r.code) || r).sigState = local;
      r.sigState = local;
    }
    return true;
  } catch (e) { toast(e.message, { bad: true }); return false; } finally { softRender(); }
}

// The lines of the screen: { todo, done }. Worked out once per drawing (the menu's number asks too).
let tdMemo = null, tdLang = '';
function tdRows() {
  if (tdMemo && tdLang === LANG) return tdMemo;
  const todo = [], done = [];
  if (REG.access && REG.rows.size) {
    const mine = [...REG.rows.values()].filter(isMine);
    for (const r of mine) {
      const all = tdMatters(r).sort((a, b) => a.p - b.p), open = all.filter((x) => !tdHidden(x));
      done.push(...all.filter(tdHidden).map((x) => ({ items: [x], head: r.code, title: x.title, mark: tdMark(x) })));
      if (!open.length) continue;
      const top = open[0];
      todo.push({ g: top.g, p: top.p, key: r.code, r, items: open, head: r.code, title: top.title, todo: top.todo, more: top.more, also: open.slice(1), href: top.href });
    }
    for (const x of tdCuts(mine).concat(tdPartners(mine))) {
      const open = x.items.some((y) => !tdHidden(y));
      if (open) todo.push(x); else done.push({ items: x.items, head: x.head, title: x.title, mark: tdMark(x.items[0]) });
    }
  }
  // Tasks and guarantees go by themselves once done or closed: nothing to review.
  for (const x of dueTasks(7)) {
    const late = x.due < today();
    todo.push({ g: x.due <= today() ? 'now' : 'soon', p: late ? 0 : 4.5, key: 'task|' + x.code + '|' + (x.id || x.text), task: true, r: spRowOf(x.code), items: [], head: x.code, title: x.text,
      todo: rt(late ? 'tdTaskLate' : 'tdTaskDue', { date: fdate(x.due) }), href: '#/sp/' + encodeURIComponent(x.code) + '/work' });
  }
  todo.sort((a, b) => TD_GROUPS.indexOf(a.g) - TD_GROUPS.indexOf(b.g) || a.p - b.p || String(a.head).localeCompare(String(b.head)));
  tdMemo = { todo, done }; tdLang = LANG;
  Promise.resolve().then(() => { tdMemo = null; });
  return tdMemo;
}
const todayCount = () => tdRows().todo.length;

// ---- the page -------------------------------------------------------------------------------------

function tdLine(x) {
  const act = async (patch, text) => { if (await tdSet(x.items, patch)) toast(text, { long: true, action: { label: rt('tdUndo'), run: () => tdSet(x.items, null) } }); };
  const at = () => ({ by: myExpert(), at: new Date().toISOString() });
  const codes = (rs) => rs.flatMap((r, i) => [i ? ', ' : null, h('a', { href: '#/sp/' + encodeURIComponent(r.code) }, r.code)]);
  const d = h('details', { class: 'td-item', open: TDF.open.has(x.key) || null, ontoggle: () => { if (d.open) TDF.open.add(x.key); else TDF.open.delete(x.key); } },
    h('summary', null,
      h('span', { class: 'td-sp' }, h('b', null, x.head), h('span', { class: 'clamp' }, x.sub || (x.r ? spShort(x.r) : ''))),
      h('span', { class: 'td-what' }, h('b', null, x.title), h('span', { class: 'td-do' }, x.task ? null : h('i', null, rt('tdDo') + ' '), x.todo)),
      icon('chevron')),
    h('div', { class: 'td-more' },
      x.table ? h('table', null, h('tbody', null, x.table.map((y) => h('tr', null, h('td', null, h('b', { class: 'clamp' }, y.name), h('small', null, codes(y.rs))), h('td', { class: 'num' }, y.val))))) : null,
      (x.more || []).length ? h('ul', null, x.more.map((y) => h('li', null, y))) : null,
      (x.also || []).length ? [h('p', { class: 'td-also' }, rt('tdAlso')), h('ul', null, x.also.map((y) => h('li', null, h('b', null, y.title), '. ', y.more.length ? y.more.join('. ') : null)))] : null,
      h('div', { class: 'td-act' },
        x.items.length ? h('button', { class: 'btn btn-sm btn-dark', type: 'button', onclick: () => act(Object.assign({ st: 'done' }, at()), rt('tdDoneToast')) }, icon('check'), rt('tdReviewed')) : null,
        x.r ? h('a', { class: 'btn btn-sm', href: x.task ? x.href : '#/sp/' + encodeURIComponent(x.r.code) }, rt(x.task ? 'tdOpenTask' : 'tdOpenSp')) : null,
        x.href && /^#\/tracked/.test(x.href) ? h('a', { class: 'btn btn-sm', href: x.href }, rt('tdOpenC')) : null,
        x.items.length ? h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { const until = addDays(today(), 7); act(Object.assign({ st: 'later', until }, at()), rt('tdLaterToast', { date: fdate(until) })); } }, rt('tdLater')) : null)));
  return d;
}
function tdTodo(todo, showHistory) {
  if (!todo.length) return h('div', { class: 'card empty section' }, h('b', null, rt('tdNone')), h('p', { class: 'muted small' }, rt('tdNoneHint')), h('button', { class: 'btn', type: 'button', onclick: showHistory }, rt('tdAllHistory')));
  return [TD_GROUPS.map((g) => {
    const list = todo.filter((x) => x.g === g);
    return list.length ? h('section', { class: 'td-group' }, h('h2', null, rt('tdG_' + g), h('span', null, rt('tdGh_' + g))), h('div', { class: 'td-list' }, list.map(tdLine))) : null;
  }), h('div', { class: 'td-rest' }, h('p', null, rt('tdRest')), h('button', { class: 'btn btn-sm', type: 'button', onclick: showHistory }, rt('tdAllHistory')))];
}
function tdDone(done) {
  return h('section', { class: 'td-group' }, h('h2', null, rt('tdTabDone'), h('span', null, rt('tdDoneHint'))),
    h('div', { class: 'td-list' }, done.map((x) => h('div', { class: 'td-hrow' },
      h('span', { class: 'td-sp' }, h('b', null, x.head)),
      h('span', { class: 'td-what' }, h('b', null, x.title), h('span', { class: 'td-do' }, join([x.mark.st === 'later' ? rt('tdLaterTill', { date: fdate(x.mark.until) }) : rt('tdDoneAt', { date: fdate(sgDate(x.mark.at)) }), x.mark.by]))),
      h('button', { class: 'btn btn-sm', type: 'button', onclick: () => tdSet(x.items, null) }, rt('tdUndo'))))));
}
// Everything that changed, one line per sub-project: how many of what, the changes themselves inside.
const HS_KIND = { act: 'act', payment: 'pay', due: 'pay', funding: 'pay', eib_pay: 'pay', doc: 'doc', change: 'change', value: 'change', status: 'change', end: 'change', subvention: 'subv',
  tender_status: 'tender', timeline: 'tender', contract_new: 'tender', stage_contract: 'tender', bids: 'tender', pz_change: 'tender', complaint: 'tender', complaint_status: 'tender' };
function tdHistory(redraw) {
  const since = addDays(today(), -TDF.days);
  const list = [...REG.rows.values()].filter(isMine).map((r) => ({ r, items: spSignalItems(r, since).sort((a, b) => b.at.localeCompare(a.at)) })).filter((x) => x.items.length)
    .sort((a, b) => b.items[0].at.localeCompare(a.items[0].at) || a.r.code.localeCompare(b.r.code));
  const line = ({ r, items }) => {
    const n = {};
    for (const x of items) { const k = x.src === 'sig' ? 'risk' : HS_KIND[x.type] || 'risk'; n[k] = (n[k] || 0) + 1; }
    const body = h('div', { class: 'td-more' }), key = 'h|' + r.code;
    // The list of a sub-project is drawn when it is opened.
    const draw = () => { if (!body.firstChild) fill(body, h('div', { class: 'ev-feed' }, items.map((x) => h('a', { class: 'ev-row', href: x.href }, h('span', { class: 'd num' }, fdate(x.at)), h('span', null, h('b', null, x.title), x.who ? ' · ' + x.who : '', x.text ? h('div', { class: 'cell-sub' }, String(x.text).slice(0, 160)) : null))))); };
    const d = h('details', { class: 'td-item hist', open: TDF.open.has(key) || null, ontoggle: () => { if (d.open) { TDF.open.add(key); draw(); } else TDF.open.delete(key); } },
      h('summary', null, h('span', { class: 'td-sp' }, h('b', null, r.code), h('span', { class: 'clamp' }, spShort(r))),
        h('span', { class: 'td-what' }, Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => rt('hs_' + k) + ': ' + v).join(', '), h('span', { class: 'td-do num' }, rt('hsLast', { date: fdate(items[0].at) }))), icon('chevron')), body);
    if (TDF.open.has(key)) draw();
    return d;
  };
  return h('section', { class: 'td-group' }, h('h2', null, rt('tdHist', { n: TDF.days }), h('span', null, rt('tdHistHint'))),
    list.length ? h('div', { class: 'td-list' }, list.map(line)) : h('div', { class: 'card empty' }, h('b', null, rt('sgNone', { n: TDF.days }))),
    TDF.days < 90 ? h('div', { class: 'row after', style: 'margin-top:14px' }, h('button', { class: 'btn', type: 'button', onclick: () => { TDF.days = 90; redraw(); } }, rt('tdHist90'))) : null);
}
function todayPage(tab) {
  const mineN = [...REG.rows.values()].filter(isMine).length;
  if (!REG.rows.size) return [h('div', { class: 'card empty section' }, t('ui.loading'))];
  TDF.tab = tab === 'history' ? 'hist' : tab === 'reviewed' ? 'done' : 'todo';
  const { todo, done } = tdRows(), n = todo.length;
  const go = (k) => { location.hash = '#/today' + ({ hist: '/history', done: '/reviewed' }[k] || ''); };
  const day = new Date().toLocaleDateString(LANG === 'uk' ? 'uk-UA' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const box = h('div');
  const draw = () => fill(box, TDF.tab === 'hist' ? tdHistory(draw) : TDF.tab === 'done' && done.length ? tdDone(done) : tdTodo(todo, () => go('hist')));
  if (mineN) draw(); else fill(box, h('div', { class: 'card empty section' }, h('b', null, rt('tdNoMine', { who: myManager() })), h('p', { class: 'muted small' }, rt('tdNoMineHint')), h('a', { class: 'btn', href: '#/settings' }, t('nav.settings'))));
  return [pageHead(day, n ? titleGrad(n + ' ' + (LANG === 'uk' ? plural(n, 'справа', 'справи', 'справ') : n === 1 ? 'matter' : 'matters'), LANG === 'uk' ? plural(n, 'потребує уваги', 'потребують уваги', 'потребують уваги') : n === 1 ? 'needs your attention' : 'need your attention') : rt('tdTitle0'), mineN ? rt('tdLead', { n: mineN, d: spWord(mineN) }) : null),
    mineN ? pills([['todo', rt('tdTabTodo'), n || null]].concat(done.length ? [['done', rt('tdTabDone'), done.length]] : [], [['hist', rt('tdTabHist')]]), TDF.tab === 'done' && !done.length ? 'todo' : TDF.tab, go) : null, box];
}
