// What changed in a sub-project: the history of "Today" and of the card.
//
// Only what changed, never the standing state: the history of the contracts the monitor follows
// (payments, acts, amendments, new risks, lateness that began, a broken rule), the signals that showed
// up after a contract was taken on control (not those it already had), the Cabinet's new editions of the
// subvention, the EIB payments of Mindev's register, the works' end date passing. Each has its date.
const EV_IMP = new Set(['rule', 'sasu', 'complaint', 'legal', 'collusion', 'completion_overdue']);
const sgDate = (x) => String(x || '').replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3').slice(0, 10);
function spSignalItems(r, since) {
  const out = [];
  const tab = (k) => '#/sp/' + encodeURIComponent(r.code) + '/' + k;
  const add = (x) => { if (x.at && x.at >= since && x.at <= today()) out.push(x); };
  const tracked = spTracked(r);
  for (const row of tracked) {
    const who = row.number ? '№ ' + row.number : row.tid, href = '#/tracked/' + row.key;
    for (const e of row.events || []) {
      if (e.type === 'tracked' || (e.type === 'subvention' && e.new != null && Number(e.new) === Number(e.old))) continue;
      let title = '';
      try { title = eventText(e); } catch (er) { title = e.type; }
      const imp = EV_IMP.has(e.type) || (e.type === 'matrix' && Number(e.new) > Number(e.old || 0)) || (e.type === 'subvention' && (e.new == null || Number(e.new) < Number(e.old || 0)));
      add({ src: 'ev', type: e.type, imp, at: sgDate(e.at), title, text: e.type === 'payment' && e.purpose ? e.purpose : '', who, href });
    }
    // A signal counts as a change only when it appeared after the contract was taken on control.
    for (const g of row.signals || []) {
      if (g.base || !g.since) continue;
      let text = '';
      try { text = signalText(g); } catch (er) { text = ''; }
      add({ src: 'sig', type: g.type, imp: g.severity === 'high', at: sgDate(g.since), title: rt('sg_newRisk', { what: t('sig.' + g.type + '.title') }), text, who, href });
    }
  }
  // The Cabinet's latest edition changed this sub-project's subvention (unless a contract already said so).
  const sv = subvMatch(r);
  if (sv && !out.some((x) => x.type === 'subvention')) {
    const am = sv.amounts || {}, eds = (sv.editions || Object.keys(am)).slice().sort();
    for (let i = 1; i < eds.length; i++) {
      const a = Number(am[eds[i - 1]] || 0), b = Number(am[eds[i]] || 0);
      if (Math.abs(a - b) < 0.5) continue;
      add({ src: 'sv', type: 'subvention', imp: b < a, at: sgDate(eds[i]), title: rt(b < a ? 'sg_subvDown' : 'sg_subvUp', { from: fmtK(a), to: fmtK(b) }), text: sv.nreg || '', href: tab('finance') });
    }
  }
  // What refreshing Prozorro found (a new procedure, a status, a complaint, a monitoring, a change of
  // the contract): in the journal at once, here too.
  if (typeof entriesOf === 'function') {
    for (const e of entriesOf(r).filter((x) => x.kind === 'CHANGE')) {
      const day = e.day || (e.at instanceof Date ? e.at.toISOString().slice(0, 10) : String(e.at || '').slice(0, 10));
      const risky = /ДАСУ|АМКУ|SASU|AMCU|скарг|complaint/i.test(e.text || '');
      add({ src: 'pz', type: 'pz_change', imp: risky, at: day, title: e.text, text: '', href: tab(String(e.target || '').startsWith('contract:') ? 'contracts' : 'procurement') });
    }
  }
  // EIB payments of Mindev's register, one line a day: the parts of one payment come as several rows.
  const byDay = {};
  for (const p of ((r.mrd || {}).payments || [])) if (p.paid) (byDay[sgDate(p.paid)] = byDay[sgDate(p.paid)] || []).push(p);
  for (const [d, ps] of Object.entries(byDay)) {
    const eib = ps.reduce((a, x) => a + (x.eib || 0), 0), local = ps.reduce((a, x) => a + (x.local || 0), 0);
    add({ src: 'mrd', type: 'eib_pay', imp: false, at: d, title: rt('sg_eibPaid', { sum: money(eib + local) }),
      text: join([[...new Set(ps.map((x) => x.kind).filter(Boolean))].map((k) => rt('mrdK_' + k)).join(', '), local ? rt('sg_eibParts', { eib: money(eib), local: money(local) }) : null]), href: tab('finance') });
  }
  // The works' end date passed with the works not done (when no contract followed says it already).
  const st = spStage(r);
  if (st.late && st.end && !out.some((x) => x.type === 'completion_overdue')) {
    add({ src: 'st', type: 'term', imp: true, at: addDays(st.end, 1), title: rt('sg_termPassed', { date: fdate(st.end) }), text: st.pct != null ? rt('sg_termPct', { pct: st.pct }) : '', href: tab('overview') });
  }
  // Said once: a procurement followed and the contract it turned into report the same change; the same
  // edition of the subvention comes with every contract; the portal shows an old act again as a new one.
  const seen = new Set(), once = new Set(['act', 'payment', 'subvention']);
  return out.sort((a, b) => a.at.localeCompare(b.at)).filter((x) => { const k = [x.type, once.has(x.type) ? '' : x.at, x.title, x.type === 'subvention' ? '' : x.who, x.text].join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
}
