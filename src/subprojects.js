// The list of sub-projects and the sub-project card: contracts, procurement, procedure, documents, work.
// ---- list ------------------------------------------------------------------------------------

const REGF = { expert: null, programme: '', region: '', stage: '', which: '', sort: 'code', q: '', page: 0, open: false };
// The oblast of a sub-project: the first two letters of its code (KV — Київська).
const spRegion = (r) => REGION_OF[String(r.code || '').slice(0, 2)] || '';

function registryPage() {
  if (REG.access === undefined) return [h('div', { class: 'card empty section' }, t('ui.loading'))];
  if (!REG.access) return [h('div', { class: 'card empty section' }, rt('noAccess'))];
  if (REGF.expert == null) REGF.expert = myManager();
  const rows = [...REG.rows.values()];
  const status = h('span', { class: 'muted small', id: 'reg-status' }, REG.status ? h('span', { class: REG.status.bad ? 'bad' : '' }, REG.status.text) : null);
  const file = h('input', { type: 'file', accept: '.xlsx', hidden: true, onchange: () => file.files[0] && importFile(file.files[0]) });
  const mrdFile = h('input', { type: 'file', accept: '.xlsx', hidden: true, onchange: () => mrdFile.files[0] && importMrd(mrdFile.files[0]) });
  const namesFile = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => namesFile.files[0] && importNames(namesFile.files[0]) });
  const meta = REG.meta;
  // Prozorro is read only for the chosen expert's sub-projects: all 400+ would take half an hour.
  const ofExpert = () => (REGF.expert ? rows.filter((r) => spManager(r) === REGF.expert) : []);
  // One "Update": Prozorro read again now for the chosen manager's sub-projects, then (for one's own)
  // what the monitor follows brought up to date. The daily run does the same by itself, quietly.
  const refreshBtn = h('button', { class: 'btn', onclick: async () => {
    const list = ofExpert();
    if (!list.length) { toast(rt('pickExpert'), { bad: true }); return; }
    await refreshMany(list);
    if (list.some(isMine)) autoTrack(true).catch(() => {});
  } });
  const drawRefresh = () => { const n = ofExpert().length; fill(refreshBtn, icon('refresh'), rt('update')); refreshBtn.title = n ? rt('updateHint', { n, who: REGF.expert }) : rt('pickExpert'); };
  drawRefresh();
  // Payments the table's Payments sheet has under codes its SPs sheet has no row for: a check of the
  // table, not everyday work; it opens from the Data menu.
  const orphans = Object.entries((meta && meta.orphans) || {}).sort((a, b) => a[0].localeCompare(b[0]));
  const showOrphans = () => sheet(h('h2', { class: 'card-title' }, rt('orphansTitle', { n: orphans.length, sum: money(orphans.reduce((a, [, v]) => a + v, 0)) })),
    h('p', { class: 'muted small' }, rt('orphansText2')),
    h('div', { class: 'scroll' }, h('table', null, h('tbody', null, orphans.map(([c, v]) => h('tr', null, h('td', { class: 'num' }, h('b', null, c)), h('td', { class: 'r num' }, money(v))))))));
  // One visible action (Prozorro), the rest of the data work in one menu.
  const dataMenu = actionMenu(rt('dataMenu'), [
    [rt('upload'), () => file.click(), 'upload', rt('uploadHint')],
    rows.length ? [rt('mrdUpload'), () => mrdFile.click(), 'upload', rt('mrdUploadHint')] : null,
    rows.length ? [rt('export'), () => exportCentre(), 'download', rt('exportHint')] : null,
    [rt('addSp'), () => addSpDialog(null), 'plus', null],
    rows.length ? [rt('namesMenu'), () => namesFile.click(), 'upload', rt('namesHint')] : null,
    orphans.length ? [rt('orphansMenu', { n: orphans.length }), showOrphans, 'alert', rt('orphansMenuHint')] : null,
  ], 'db');
  const lead = h('span', null, meta ? rt('imported', { at: ftime(meta.at && meta.at.toDate ? meta.at.toDate().toISOString() : meta.at), by: meta.byName || '—', n: meta.rows }) : rt('noTable'),
    h('span', { class: 'lead-sub' }, rt('updNote', { at: (() => { const d = rows.map((r) => (r.pz || {}).at).filter(Boolean).sort().pop(); return d ? ftime(d) : '—'; })() })));
  const head = pageHead(rt('eyebrow'), titleGrad(rt('title1'), rt('title2')), lead,
    h('div', { class: 'head-actions' }, rows.length ? refreshBtn : null, dataMenu, file, mrdFile, namesFile, status));
  if (!rows.length) return [head];
  const experts = [...new Set(rows.map(spManager).concat([myManager()]).filter(Boolean))].sort();
  const progs = [...new Set(rows.map((r) => (r.t || {}).programme).filter(Boolean))].sort();
  const regionN = rows.reduce((m, r) => { const g = spRegion(r); if (g) m[g] = (m[g] || 0) + 1; return m; }, {});
  const regions = Object.keys(regionN).sort((a, b) => a.localeCompare(b, 'uk'));
  if (REGF.region && !regionN[REGF.region]) REGF.region = '';
  // What each row is, worked out once per drawing: stage, news, risk, the expert's work.
  const facts = new Map(rows.map((r) => {
    const st = spStage(r), news = spNews(spTracked(r)), wk = spWork(r), f = mrdFacts(r);
    const overdueTask = wk.next && wk.next.due && wk.next.due < today();
    const waiting = f ? f.waiting.filter((x) => x.days > 15).length : 0;
    const sc = scoresOf(r), conflicts = Object.keys(sc.conflict).length;
    return [r.code, { st, news, wk, rating: overallRating(sc.scores), overdueTask, waiting, conflicts,
      attention: !!(st.late || news.signals.length || overdueTask || waiting || conflicts) }];
  }));
  const F = (r) => facts.get(r.code);
  const tests = {
    attention: (r) => F(r).attention, late: (r) => !!F(r).st.late, signals: (r) => F(r).news.signals.length > 0,
    high: (r) => F(r).rating === 3, mrdmiss: (r) => mrdMissing(r).length > 0, nolink: (r) => !spTids(r).length, nocontract: (r) => ['prep', 'tender', 'retender'].includes(F(r).st.stage),
  };
  const SORTS = {
    code: (a, b) => a.code.localeCompare(b.code),
    attention: (a, b) => (F(b).attention - F(a).attention) || ((F(b).rating || 0) - (F(a).rating || 0)) || a.code.localeCompare(b.code),
    risk: (a, b) => ((F(b).rating || 0) - (F(a).rating || 0)) || a.code.localeCompare(b.code),
    late: (a, b) => ((F(b).st.late || 0) - (F(a).st.late || 0)) || a.code.localeCompare(b.code),
    visit: (a, b) => String(F(a).wk.lastVisit || '').localeCompare(String(F(b).wk.lastVisit || '')) || a.code.localeCompare(b.code),
  };
  if (!SORTS[REGF.sort]) REGF.sort = 'code';
  // The filters of the fields first; the quick chips count within them.
  function base() {
    const words = REGF.q.toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((r) => {
      const tt = r.t || {};
      if (REGF.expert && spManager(r) !== REGF.expert) return false;
      if (REGF.programme && tt.programme !== REGF.programme) return false;
      if (REGF.region && spRegion(r) !== REGF.region) return false;
      if (REGF.stage && F(r).st.stage !== REGF.stage) return false;
      if (words.length) {
        const m = mainContract(r);
        const text = [r.code, tt.name_uk, tt.name_uk_mt, tt.name_en, tt.beneficiary, tt.contractor, m && (m.c.suppliers || []).map((s) => s.name + ' ' + s.code).join(' ')].join(' ').toLowerCase();
        if (!words.every((w) => text.includes(w))) return false;
      }
      return true;
    });
  }
  const list = h('div'), chipsBox = h('div', { class: 'chips-row' });
  const RARE = [['late', rt('fLate')], ['signals', rt('fSignals')], ['nolink', rt('fNoLink')], ['mrdmiss', rt('fMrdMiss')]];
  const isRare = (k) => RARE.some((x) => x[0] === k);
  const draw = () => {
    const pool = base();
    if (REGF.which && !tests[REGF.which]) REGF.which = '';
    const shown = (REGF.which ? pool.filter(tests[REGF.which]) : pool).sort(SORTS[REGF.sort]);
    const count = (k) => pool.filter(tests[k]).length;
    // Three everyday questions as chips; the rarer ones are in the Filters, and show here once chosen.
    fill(chipsBox, pills([['', rt('all'), pool.length], ['attention', rt('fAttention'), count('attention')], ['high', rt('fHigh'), count('high')], ['nocontract', rt('fNoContract'), count('nocontract')]]
      .concat(RARE.filter(([k]) => k === REGF.which).map(([k, name]) => [k, name, count(k)])), REGF.which, (v) => { const rare = isRare(REGF.which); REGF.which = v; REGF.page = 0; if (rare) render(); else draw(); }));
    REG.shown = shown;  // "those the list shows" for the export centre
    pagedList(list, shown, REGF.page, { noSum: true }, (p) => { REGF.page = p; draw(); }, registryTable);
  };
  const set = (k) => (e) => { REGF[k] = e.target.value; REGF.page = 0; render(); };
  const q = h('input', { class: 'input grow', type: 'search', value: REGF.q, placeholder: rt('search'), 'aria-label': rt('search'), oninput: () => { REGF.q = q.value; REGF.page = 0; draw(); } });
  draw();
  // Two levels: one's own sub-projects (kept up to date by themselves) and the whole mission
  // (for the portfolio and for reference: read only on request or from the table).
  const nMine = rows.filter(isMine).length, mineOnly = REGF.expert === myManager();
  const scope = pills([[myManager(), rt('scopeMine'), nMine], ['', rt('scopeAll'), rows.length]],
    mineOnly ? myManager() : '', (v) => { REGF.expert = v; REGF.page = 0; render(); });
  return [head, h('div', { class: 'scope-switch section' }, scope), h('div', { class: 'table-card section' },
    filterBar(q, [
      // The manager is asked for only in the whole mission: "My sub-projects" has already answered it.
      mineOnly ? null : [rt('colExpert'), select([['', rt('anyExpert')]].concat(experts.map((x) => [x, x])), REGF.expert || '', set('expert'), rt('colExpert'))],
      [rt('colStage'), select([['', rt('anyStage')]].concat(STAGES.map((x) => [x, rt('stage_' + x)])), REGF.stage, set('stage'), rt('colStage'))],
      [rt('fldProgramme'), select([['', rt('anyProgramme')]].concat(progs.map((x) => [x, x])), REGF.programme, set('programme'), rt('fldProgramme'))],
      [rt('colRegion'), select([['', rt('anyRegion')]].concat(regions.map((x) => [x, x + ' (' + regionN[x] + ')'])), REGF.region, set('region'), rt('colRegion'))],
      [rt('fldOnly'), select([['', rt('fldAny')]].concat(RARE), isRare(REGF.which) ? REGF.which : '', set('which'), rt('fldOnly'))],
      [rt('sortBy'), select(Object.keys(SORTS).map((k) => [k, rt('sort_' + k)]), REGF.sort, set('sort'), rt('sortBy'))],
    ], [REGF.stage, !mineOnly && REGF.expert, REGF.programme, REGF.region, isRare(REGF.which)].filter(Boolean).length, REGF.open, (v) => { REGF.open = v; },
    () => { Object.assign(REGF, { stage: '', programme: '', region: '', page: 0 }, mineOnly ? {} : { expert: '' }, isRare(REGF.which) ? { which: '' } : {}); render(); }),
    chipsBox,
    list)];
}


// ---- the sub-project as the main object ---------------------------------------------------------
//
// Monitoring goes from a sub-project to its procurements (works, supervision, consulting engineer) and
// their contracts. The stage says where a sub-project is on that road; the contracts on control under
// it bring their signals here.
const STAGES = ['prep', 'tender', 'retender', 'contract', 'works', 'done', 'suspended', 'withdrawn'];
const STAGE_OF_STATUS = { 'Not started': 'prep', 'Ongoing tender': 'tender', 'Re-tender': 'retender', 'Preparation for construction': 'contract',
  'Ongoing construction': 'works', Completed: 'done', Commissioned: 'done', Suspended: 'suspended', 'Withdrawal initiated': 'withdrawn' };
const RUN = ['active.enquiries', 'active.tendering', 'active.pre-qualification', 'active.pre-qualification.stand-still', 'active.auction', 'active.qualification', 'active.awarded', 'active'];
function spStage(r) {
  const tt = r.t || {}, works = (r.tenders || []).filter((x) => tKind(x.kind) === 'works');
  const pzWorks = ((r.pz || {}).tenders || []).filter((t0) => isWorksTender(t0));
  const m = mainContract(r), pw = primaryWorks(r);
  // A contract counts while it is in force: one terminated (ended early, or finished) no longer
  // holds the sub-project at "contract" or makes it late. A re-tender after the last contract ended
  // is a re-tender, whatever the table still says of the old contract.
  const live = m && m.c.status === 'active' ? m : null;
  const ended = m && m.c.status !== 'active' ? m : pw && pw.prev ? { c: pw.prev.c, t0: pw.prev.t0 } : null;
  const running = pzWorks.some((t0) => RUN.includes(t0.status)) || works.some((x) => ['Ongoing', 'Evaluation', 'Awarded'].includes(x.status));
  const tableSigned = (!pw || pw.mode === 'sheet') && (works.some((x) => x.status === 'Contract Signed') || !!(tt.contract_date || tt.contractor || toNum(tt.contract_sum) > 0));
  const pct = pctOf(spStatus(r).pct);
  let data = null;
  if (pct != null && pct >= 100) data = 'done';
  else if (live || tableSigned) data = pct > 0 ? 'works' : 'contract';
  else if (running) data = ended || works.length > 1 || pzWorks.length > 1 ? 'retender' : 'tender';
  else if (ended && pct > 0) data = 'suspended';
  else if (works.length || pzWorks.length) data = 'retender';
  const table = STAGE_OF_STATUS[tt.status] || null;
  // The table's status unless the data are clearer: a contract in force or done works move it on;
  // a contract that ended with a new tender running takes it back to re-tender.
  const order = (s) => ['prep', 'tender', 'retender', 'contract', 'works', 'done'].indexOf(s);
  let stage = table && ['suspended', 'withdrawn'].includes(table) ? table : (data && order(data) > order(table || 'prep') ? data : table || data || 'prep');
  if (ended && running && ['contract', 'works'].includes(stage)) stage = 'retender';
  // Late: the completion date of the contract in force (or the table's) passed with the works unfinished.
  const end = (live && live.c.end) || (!ended ? tt.completion : null) || null;
  const late = end && end < today() && (pct == null || pct < 100) && ['contract', 'works', 'suspended'].includes(stage) ? dayDiff(end, today()) : null;
  const failed = works.filter((x) => /No Bids|All Rejected|Cancel/i.test(x.status || '')).length + pzWorks.filter((t0) => ['unsuccessful', 'cancelled'].includes(t0.status) && !works.some((x) => x.pz === t0.tid)).length;
  const lastIssued = works.map((x) => x.issued).concat(pzWorks.map((t0) => t0.date)).filter(Boolean).sort().pop() || null;
  return { stage, from: table && stage === table ? 'table' : 'data', pct, end, late, failed, lastIssued, ended: ended ? ended.c : null,
    signed: live ? live.c.signed : ended ? null : (works.find((x) => x.status === 'Contract Signed') || {}).contract_date || tt.contract_date || null };
}
const stageChip = (st) => h('span', { class: 'stage st-' + st.stage }, rt('stage_' + st.stage));
// Contracts and procurements on control that belong to this sub-project (by its Prozorro ids).
function spTracked(r) {
  const tids = new Set(spTids(r));
  return ((state.trackedIndex || {}).items || []).filter((x) => tids.has(x.tid) && onTeamList(x.key));
}
// What is new there: signals since the contract was taken on control, and the alerts of the list.
function spNews(rows) {
  const signals = rows.flatMap((x) => (x.signals || []).filter((g) => !g.base).map((g) => Object.assign({ row: x }, g)));
  const alerts = [...new Set(rows.flatMap((x) => x.alerts || []).filter((a) => a !== 'risk'))];
  return { signals, alerts };
}
// The expert's side: the next task and the last visit.
function spWork(r) {
  const next = openTasks(r).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')))[0] || null;
  const visits = activities(r).filter((a) => a.kind === 'VISIT' && a.date).map((a) => a.date).sort();
  return { next, lastVisit: visits[visits.length - 1] || null, visits: visits.length };
}

function registryTable(rows) {
  if (!rows.length) return h('div', { class: 'empty' }, t('qs.none'));
  const L = { c: rt('colCode'), s: rt('colSp'), st: rt('colStage'), k: rt('colContract'), g: rt('colDone'), r: rt('colRisk'), w: rt('colWork') };
  const oneManager = !!REGF.expert;
  // The expert's column only when somebody in the list has a task or a visit to show.
  const withWork = (REG.shown || rows).some((r) => { const w = spWork(r); return w.next || w.lastVisit; });
  const cols = ['c', 's', 'st', 'k', 'g', 'r'].concat(withWork ? ['w'] : []);
  return h('div', { class: 'scroll' }, h('table', { class: 'stack-mobile reg-table' },
    h('colgroup', null, cols.map((k) => h('col', { class: 'rc-' + k }))),
    h('thead', null, h('tr', null, cols.map((k) => h('th', null, L[k])))),
    h('tbody', null, rows.map((r) => {
      const tt = r.t || {};
      const m = mainContract(r);
      const tids = spTids(r);
      const st = spStage(r), news = spNews(spTracked(r)), wk = spWork(r);
      const rating = overallRating(scoresOf(r).scores);
      const open = () => { location.hash = '#/sp/' + encodeURIComponent(r.code); };
      return h('tr', { class: 'click', tabindex: 0, onclick: open, onkeydown: (e) => { if (e.key === 'Enter') open(); } },
        td(L.c, { class: 'num' }, h('b', null, r.code), h('div', { class: 'cell-sub' }, join([tt.programme, tt.batch && 'B' + tt.batch])), !oneManager && spManager(r) ? h('div', { class: 'cell-sub clamp1' + (isMine(r) ? ' mine' : '') }, spManager(r)) : null, tt.manual ? h('div', { class: 'cell-sub' }, rt('manualTag')) : null),
        td(L.s, { class: 'w-text' }, h('div', { class: 'sp-name' }, tt.name_uk || tt.name_uk_mt || tt.name_en || '—', !tt.name_uk && tt.name_uk_mt ? h('span', { class: 'mt-tag', title: rt('mtHint') }, rt('mtTag')) : null), h('div', { class: 'cell-sub clamp1' }, join([spRegion(r) && spRegion(r) + ' ' + rt('oblShort'), tt.beneficiary]))),
        td(L.st, null, stageChip(st), st.late ? h('div', { class: 'cell-sub bad' }, rt('lateBy', { n: st.late })) : null,
          !tids.length ? h('div', { class: 'cell-sub' }, ((r.pz || {}).cand || []).length ? h('span', { class: 'warn-text' }, rt('candidates', { n: r.pz.cand.length })) : rt('notLinked'))
            : st.signed && ['contract', 'works'].includes(st.stage) ? h('div', { class: 'cell-sub' }, rt('signedOn', { date: fdate(st.signed) })) : null),
        td(L.k, { class: 'w-party' }, m ? [h('div', { class: 'cell-main clamp1' }, ((m.c.suppliers || [])[0] || {}).name || '—'), h('div', { class: 'cell-sub' }, join([m.c.number && '№ ' + m.c.number, m.c.value ? money(m.c.value.amount) : null]))]
          : tt.contractor ? tt.contractor : h('span', { class: 'faint' }, '—')),
        // Before a works contract there is nothing to have done: a dash, not "0%".
        td(L.g, { class: 'num' }, ['prep', 'tender', 'retender'].includes(st.stage) && !st.pct ? h('span', { class: 'faint' }, '—')
          : [h('b', null, st.pct != null ? st.pct + '%' : '—'), paidShare(r) != null ? h('div', { class: 'cell-sub' }, rt('paidShort', { pct: paidShare(r) })) : null]),
        td(L.r, null, h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' },
          rating ? h('span', { class: 'sev ' + ['', 'low', 'medium', 'high'][rating], title: rt('overall', { n: rating }) }, rt('riskShort', { n: rating })) : null,
          (() => { const n = Object.keys(scoresOf(r).conflict).length; return n ? h('span', { class: 'sev medium', title: rt('kpiConflict', { n }) }, rt('reviewShort', { n })) : null; })(),
          news.signals.length ? h('span', { class: 'tag' }, rt('newSignals', { n: news.signals.length })) : null,
          news.alerts.length ? h('div', { class: 'alert-lines' }, news.alerts.slice(0, 3).map((a) => h('span', null, t('tra.' + a)))) : null)),
        !withWork ? null : td(L.w, { class: 'small' }, wk.next ? h('div', { class: wk.next.due && wk.next.due < today() ? 'bad' : '' }, h('b', null, wk.next.due ? fdate(wk.next.due) : '—'), ' ', h('span', { class: 'clamp1' }, wk.next.text)) : null,
          h('div', { class: 'cell-sub' }, wk.lastVisit ? rt('lastVisit', { date: fdate(wk.lastVisit) }) : rt('noVisit'))));
    }))));
}

const C_ORDER = { active: 0, pending: 1, terminated: 2 };
const normNo = (x) => String(x || '').toUpperCase().replace(/[^0-9A-ZА-ЯІЇЄҐ]/g, '');
function spContracts(r) {
  const out = [];
  for (const t0 of ((r.pz || {}).tenders || [])) {
    for (const c of t0.contracts || []) if (c.status !== 'cancelled') out.push({ t0, c, role: procRole(r, t0) });
  }
  return out.sort((a, b) => (C_ORDER[a.c.status] ?? 3) - (C_ORDER[b.c.status] ?? 3) || String(b.c.signed || '').localeCompare(String(a.c.signed || '')));
}
function contractFacts(r, it) {
  const { c, role } = it;
  const row = ((state.trackedIndex || {}).items || []).find((y) => y.key === c.id || y.contract_id === c.id) || null;
  const mrd = r.mrd || {};
  const mc = (mrd.contracts || []).find((x) => x.number && c.number && normNo(x.number) === normNo(c.number))
    || (mrd.contracts || []).filter((x) => x.role === role).length === 1 && (mrd.contracts || []).find((x) => x.role === role) || null;
  const eibPays = MRD_KINDS[role] ? mrdPaysOf(r, role, c).filter((x) => x.paid) : [];
  const value = (c.value || {}).amount || (row && row.totals && row.totals.value) || 0;
  const tt = (row && row.totals) || {};
  const paid = tt.paid_total || tt.paid || 0;
  const end = c.end || (row && row.end);
  const left = end && c.status === 'active' ? dayDiff(today(), end) : null;
  return { row, mc, eibPays, eib: eibPays.reduce((a, x) => a + (x.eib || 0), 0), local: eibPays.reduce((a, x) => a + (x.local || 0), 0),
    value, paid, paidPct: value && paid ? Math.round((paid / value) * 100) : (row && row.paid_pct != null ? Math.round(row.paid_pct) : null),
    actsPct: row && row.acts_pct != null ? Math.round(row.acts_pct) : null, end, left };
}
const prozorro_role = (title) => (/технічн\S*\s+нагляд/i.test(title || '') ? 'ts' : /інженер\S*[\s-]*консультант|консультаційн/i.test(title || '') ? 'csc' : /авторськ\S*\s+нагляд/i.test(title || '') ? 'author' : /про[еє]кт/i.test(title || '') ? 'design' : 'other');

// The money in figures from the table: investment, the loan's part, contract, paid, this year's subvention.

// Where the sub-project stands: the table's PROJECT PROGRESS columns (% of completion, Update date,
// Coments), kept up to date here. An edit is kept apart from the table's own values, so uploading
// the table again does not undo it unless the table's update date is newer.
function spStatus(r) {
  const tt = r.t || {}, st = (r.work || {}).status;
  const mine = st && (!tt.upd || String(st.upd || '') >= String(tt.upd));
  return mine ? { pct: st.pct, upd: st.upd, comment: st.comment, by: st.by, app: true } : { pct: tt.pct, upd: tt.upd, comment: tt.comment, app: false };
}
// A sub-project the table does not have yet, added by hand (and its fields edited the same way).
const SP_CODE = /^[A-Z]{2}\d{2}[A-Z]?_\d{2}(-[A-Z])?$/;
function addSpDialog(r0) {
  const tt0 = (r0 && r0.t) || {};
  const experts = [...new Set([...REG.rows.values()].map((x) => (x.t || {}).expert).filter(Boolean).concat([myExpert()]))].filter(Boolean).sort();
  const progs = [...new Set(['URP III', 'URP', 'UERP'].concat([...REG.rows.values()].map((x) => (x.t || {}).programme).filter(Boolean)))];
  const inp = (key, ph, v) => { const el = h('input', { class: 'input', placeholder: ph || '', 'aria-label': rt('f_' + key) }); el.value = v || ''; return el; };
  const code = inp('code', 'OD08_05', r0 && r0.code);
  if (r0) code.disabled = true;
  const prog = select(progs.map((x) => [x, x]), tt0.programme || 'URP III', () => {}, rt('f_programme'));
  const batch = inp('batch', '8', tt0.batch), office = inp('office', 'Odesa', tt0.office);
  const nameUk = inp('name_uk', '', tt0.name_uk), nameEn = inp('name_en', '', tt0.name_en);
  const expert = select(experts.map((x) => [x, x]), tt0.expert || REG.access.expert || myExpert(), () => {}, rt('f_expert'));
  const ben = inp('beneficiary', '', tt0.beneficiary), benId = inp('beneficiary_id', '', tt0.beneficiary_id);
  const pz = inp('pz', 'UA-2026-…', '');
  const msg = h('div', { class: 'small' });
  const f = (key, el) => h('label', { class: 'field' }, h('span', null, rt('f_' + key)), el);
  const save = h('button', { class: 'btn btn-dark', onclick: async () => {
    const c = normCode(code.value);
    if (!SP_CODE.test(c)) { fill(msg, h('span', { class: 'bad' }, rt('spCodeBad'))); return; }
    if (!r0 && REG.rows.has(c)) { fill(msg, h('span', { class: 'bad' }, rt('spExists', { code: c }))); return; }
    if (!nameUk.value.trim() && !nameEn.value.trim()) { fill(msg, h('span', { class: 'bad' }, rt('spNameNeeded'))); return; }
    save.disabled = true;
    try {
      const fields = { programme: prog.value, batch: batch.value.trim(), office: office.value.trim(), name_uk: nameUk.value.trim(), name_en: nameEn.value.trim(),
        expert: expert.value, beneficiary: ben.value.trim(), beneficiary_id: benId.value.trim() };
      const ids = [...new Set(String(pz.value).match(PZ_ID) || [])];
      let patch;
      if (!r0 || tt0.manual) patch = { code: c, t: Object.assign({}, tt0, fields, { codes: [c], manual: true }) };
      else {
        // A sub-project of the table: the edits go apart (overrides) and outlive the next upload; a
        // field set back to the table's value stops being an edit.
        const table = r0.tTable || tt0, ov = {};
        for (const [k, v] of Object.entries(fields)) ov[k] = String(v || '') === String(table[k] || '') ? cloud.DEL() : v;
        patch = { overrides: ov };
      }
      await cloud.updateRegistry(c, patch);
      if (ids.length) await cloud.linkTids(c, { add: ids });
      closeSheet();
      location.hash = '#/sp/' + encodeURIComponent(c);
      toast(rt(r0 ? 'spSaved' : 'spAdded', { code: c }));
    } catch (e) { fill(msg, h('span', { class: 'bad' }, (e && e.code === 'permission-denied') ? rt('denied') : e.message)); save.disabled = false; }
  } }, rt(r0 ? 'stSave' : 'spAdd'));
  sheet(h('h2', { class: 'card-title' }, rt(r0 ? 'editSp' : 'addSp')), h('p', { class: 'muted small' }, rt('addSpHint')),
    h('div', { class: 'sp-form' }, f('code', code), f('programme', prog), f('batch', batch), f('office', office),
      h('div', { class: 'wide' }, f('name_uk', nameUk)), h('div', { class: 'wide' }, f('name_en', nameEn)), f('expert', expert), f('beneficiary_id', benId),
      h('div', { class: 'wide' }, f('beneficiary', ben)), r0 ? null : h('div', { class: 'wide' }, f('pz', pz))),
    h('div', { class: 'row', style: 'margin-top:12px' }, save), msg);
}

const roleOfSheet = (k) => tKind(k) || null;
function procItems(r) {
  const byTid = Object.fromEntries((((r.pz || {}).tenders) || []).map((x) => [x.tid, x]));
  const rows = r.tenders || [];
  const items = spTids(r).map((tid) => {
    const t0 = byTid[tid] || null, x = rows.find((y) => y.pz === tid) || null;
    const role = procRole(r, t0, x);
    return { tid, t0, x, role, day: (t0 && t0.date) || (x && x.issued) || '' };
  });
  // Rows of the sheet with no Prozorro id: they are part of the story too.
  for (const x of rows.filter((y) => !y.pz)) items.push({ tid: null, t0: null, x, role: roleOfSheet(x.kind) || 'other', day: x.issued || '' });
  for (const role of PROC_ROLES) {
    const list = items.filter((i) => i.role === role).sort((a, b) => String(a.day).localeCompare(String(b.day)));
    list.forEach((i, n) => { i.attempt = n + 1; i.of = list.length; });
  }
  return items;
}
// ---- the expert's work: tasks, weekly journal, marks on procurements --------------------------
//
// Kept in registry/{code}.work for the team: {tasks: [{id, text, due, who, done}], log: [{id, date,
// kind, text, who, done}], marks: {tid: {td, assist, monitor}}}.

// The journal's kinds are the workbook's own "Activity" list, so they go back into it as they are.
const WORK_KINDS = ['VISIT', 'PROCUREMENT ANALYSE', 'COST VERIFICATION', 'CONSULTING', 'RISK MANAGEMENT', 'EX-POST REVIEW'];
const OLD_KIND = { td: 'PROCUREMENT ANALYSE', assist: 'CONSULTING', monitor: 'RISK MANAGEMENT', visit: 'VISIT', request: 'CONSULTING', meeting: 'CONSULTING', report: 'EX-POST REVIEW', other: '' };
const activityOf = (k) => (WORK_KINDS.includes(k) ? k : OLD_KIND[k] || '');
const kindLabel = (k) => { const a = activityOf(k); return a ? rt('kind_' + a.replace(/\W+/g, '_')) : rt('kind_other'); };
// The expert one works as: the one chosen in Settings first (as myManager), then the access list, then the account.
const myExpert = () => (REG.profile && REG.profile.expert) || (REG.access && REG.access.expert) || (state.user && (state.user.displayName || state.user.email)) || '';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function saveWork(r, change) {
  const w = JSON.parse(JSON.stringify((spRowOf(r.code) || r).work || {}));  // as it is now, not as the page was drawn
  w.tasks = w.tasks || []; w.log = w.log || []; w.marks = w.marks || {}; w.guarantees = w.guarantees || [];
  change(w);
  return cloud.updateRegistry(r.code, { work: w });
}
// ISO week and its days, written as the table's weekly columns are ("Week 47 (16.11-22.11)").
function weekOf(day) {
  const d = new Date(day + 'T12:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7;
  const mon = new Date(d); mon.setUTCDate(d.getUTCDate() - dow);
  const sun = new Date(mon); sun.setUTCDate(mon.getUTCDate() + 6);
  const thu = new Date(mon); thu.setUTCDate(mon.getUTCDate() + 3);
  const jan1 = new Date(Date.UTC(thu.getUTCFullYear(), 0, 1, 12));  // noon, as `thu`: whole days between them
  const n = Math.ceil(((thu - jan1) / 864e5 + 1) / 7);
  const f = (x) => String(x.getUTCDate()).padStart(2, '0') + '.' + String(x.getUTCMonth() + 1).padStart(2, '0');
  return { n, label: `Week ${n} (${f(mon)}-${f(sun)})` };
}
function marksRow(r, tid) {
  const m = (((r.work || {}).marks || {})[tid]) || {};
  return h('div', { class: 'chips', style: 'margin:6px 0 0' }, ['td', 'assist', 'monitor'].map((k) => h('button', {
    class: 'tag mark' + (m[k] ? ' ok' : ''), type: 'button', title: rt('markHint'),
    onclick: () => saveWork(r, (w) => { w.marks[tid] = Object.assign({}, w.marks[tid], { [k]: !m[k] }); }),
  }, (m[k] ? '✓ ' : '') + rt('mark_' + k))));
}
// Tasks due for me (given to me, or to nobody on my sub-projects) by today: for "Today".
function dueTasks(within = 0) {
  if (!REG.access) return [];
  const me = myExpert(), until = addDays(today(), within), out = [];
  for (const r of REG.rows.values()) {
    for (const x of openTasks(r)) {
      if (x.due && x.due <= until && (x.who ? x.who === me : isMine(r))) out.push(Object.assign({ code: r.code, name: (r.t || {}).name_uk || (r.t || {}).name_en || '' }, x));
    }
    // A guarantee ending within 30 days (or already ended and not closed) is a task of the sub-project's expert.
    if (!isMine(r)) continue;
    for (const g of ((r.work || {}).guarantees || [])) {
      if (!g.closed && g.until && g.until <= addDays(until, 30)) {
        out.push({ code: r.code, name: (r.t || {}).name_uk || (r.t || {}).name_en || '', due: addDays(g.until, -30) < today() ? g.until : addDays(g.until, -30),
          text: rt(g.until < today() ? 'gExpired' : 'gExpiring', { kind: rt('g_' + g.kind), date: fdate(g.until), bank: g.bank || '' }), guarantee: true });
      }
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

// Bank guarantees the team keeps for a sub-project: bid, performance, advance repayment, warranty.
const G_KINDS = ['performance', 'advance', 'bid', 'warranty'];
function guaranteesCard(r, after) {
  const put = (change) => saveWork(r, change).then(() => after && after()).catch((e) => toast(e.message, { bad: true }));
  const list = (((r.work || {}).guarantees) || []).slice().sort((a, b) => String(a.until || '9').localeCompare(String(b.until || '9')));
  const kind = select(G_KINDS.map((k) => [k, rt('g_' + k)]), 'performance', () => {}, rt('gKind'));
  const bank = h('input', { class: 'input', placeholder: rt('gBank'), 'aria-label': rt('gBank') });
  const number = h('input', { class: 'input', placeholder: rt('gNumber'), 'aria-label': rt('gNumber') });
  const amount = h('input', { class: 'input', type: 'number', min: 0, step: 'any', inputmode: 'decimal', placeholder: rt('gAmount'), 'aria-label': rt('gAmount') });
  const until = h('input', { class: 'input', type: 'date', 'aria-label': rt('gUntil') });
  const state_ = (g) => (g.closed ? 'closed' : !g.until ? '' : g.until < today() ? 'expired' : g.until <= addDays(today(), 30) ? 'soon' : 'ok');
  return h('div', { class: 'card pad section' },
    h('p', { class: 'muted small' }, rt('gHint')),
    list.length ? h('div', { class: 'scroll' }, h('table', { class: 'stack-mobile' },
      h('thead', null, h('tr', null, [rt('gKind'), rt('gBank'), rt('gAmount'), rt('gUntil'), ''].map((x) => h('th', null, x)))),
      h('tbody', null, list.map((g) => {
        const st = state_(g);
        return h('tr', null,
          td(rt('gKind'), null, h('b', null, rt('g_' + g.kind)), g.number ? h('div', { class: 'cell-sub' }, '№ ' + g.number) : null),
          td(rt('gBank'), { class: 'w-party' }, g.bank || '—'),
          td(rt('gAmount'), { class: 'num' }, g.amount != null ? money(g.amount) : '—'),
          td(rt('gUntil'), null, g.until ? h('span', { class: st === 'expired' ? 'bad' : '' }, fdate(g.until)) : '—',
            st && st !== 'ok' ? h('div', null, h('span', { class: 'sev ' + (st === 'expired' ? 'high' : st === 'soon' ? 'medium' : 'low') }, rt('gSt_' + st, { n: g.until ? Math.max(0, Math.round((new Date(g.until) - new Date(today())) / 864e5)) : '' }))) : null),
          td('', { class: 'r' }, h('div', { class: 'row', style: 'justify-content:flex-end' },
            h('button', { class: 'btn btn-sm', onclick: () => put( (w) => { const x = w.guarantees.find((y) => y.id === g.id); if (x) x.closed = !x.closed; }) }, g.closed ? rt('gReopen') : rt('gClose')),
            h('button', { class: 'btn btn-icon btn-sm', 'aria-label': rt('remove'), onclick: () => put( (w) => { w.guarantees = w.guarantees.filter((y) => y.id !== g.id); }) }, icon('x')))));
      })))) : h('p', { class: 'muted small' }, rt('gNone')),
    h('div', { class: 'work-form g' }, kind, bank, number, amount, h('label', { class: 'wf-field' }, h('span', null, rt('gUntil')), until), h('button', { class: 'btn btn-sm btn-dark', onclick: () => {
      if (!until.value && !amount.value) return;
      put( (w) => w.guarantees.push({ id: uid(), kind: kind.value, bank: bank.value.trim().slice(0, 200), number: number.value.trim().slice(0, 60),
        amount: amount.value ? Number(amount.value) : null, until: until.value || null, by: myExpert(), at: today() }));
    } }, rt('add'))));
}
// Guarantees of the sub-project a contract on control belongs to (for its card).
const guaranteesOfTid = (tid) => { const r = REG.access ? [...REG.rows.values()].find((x) => spTids(x).includes(tid)) : null; return r ? ((r.work || {}).guarantees || []) : null; };

// The rules' verdict on one procurement of the sheet: compliant, broken (why) or not checked.
function verdictCell(v) {
  if (!v.k) return h('span', { class: 'faint' }, '—');
  const notes = v.found.filter((f) => f.st !== 'ok').map((f) => ruleText(f) + (f.st === 'check' ? ' (' + rt('pfToCheck') + ')' : ''));
  return [h('span', { class: 'sev ' + (v.verdict === 'bad' ? 'high' : v.verdict === 'ok' ? 'ok' : '') }, rt('pfV_' + v.verdict)), notes.length ? h('div', { class: 'cell-sub' }, notes.join('; ')) : null];
}

function paymentsCard(r) {
  const box = h('div');
  const m = mainContract(r);
  if (!m) return null;
  const sup = (m.c.suppliers || [])[0] || {};
  const run = async () => {
    fill(box, h('p', { class: 'muted small' }, t('ui.loading')));
    try {
      const from = m.c.signed || addDays(today(), -365);
      const out = [];
      for (let a = from; a <= today(); a = addDays(a, 92)) {
        const b = addDays(a, 91) < today() ? addDays(a, 91) : today();
        out.push(...((await portal('/v2/api/transactions/', { payers_edrpous: m.t0.buyer, recipt_edrpous: sup.code, startdate: a, enddate: b })) || []));
      }
      const sum = out.reduce((s, x) => s + Number(x.amount || 0), 0);
      fill(box, out.length ? [h('p', { class: 'small' }, rt('paidSum', { sum: money(sum), n: out.length, from: fdate(from) })),
        h('div', { class: 'explain' }, out.sort((a, b) => (a.trans_date || '').localeCompare(b.trans_date || '')).map((x) => h('div', null,
          h('span', { class: 'num' }, fdate((x.trans_date || '').slice(0, 10)) + ' · ' + money(Number(x.amount || 0))), h('span', { class: 'faint small' }, ' · ' + String(x.payment_details || '').slice(0, 200)))))]
        : h('p', { class: 'muted small' }, rt('noPayments')));
    } catch (e) { fill(box, h('p', { class: 'small bad' }, e.message)); }
  };
  return h('div', { class: 'card pad section' },
    h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, rt('payments')), r.paid != null ? h('span', { class: 'faint small' }, rt('tablePaid', { sum: money(r.paid) })) : null),
    sup.code ? h('button', { class: 'btn btn-sm', onclick: run }, icon('money'), rt('loadPayments')) : null, box);
}
