// The router and the start of the app. Loaded last.
'use strict';

// ---- router ------------------------------------------------------------------------------------------

const CID_RX = /^([0-9a-f]{32}|sp\d{3,20}|tn[0-9a-f]{32})$/;
// The addresses of the former "Монітор розрахунків" and of the registry before #/sp/: where each
// leads now ("" = the list of sub-projects), or null when the address is a current one.
function legacyRoute(route, parts) {
  if (route === 'registry') return parts[1] === 'summary' ? '#/portfolio' : parts[1] ? '#/sp/' + parts.slice(1).join('/') : '#/';
  if (['feed', 'reminders', 'signals'].includes(route)) return '#/today';
  if (route === 'eib') return '#/search/eib';
  if (route === 'method') return '#/settings';
  if (route === 'tracked') return CID_RX.test(parts[1] || '') ? null : '';
  if (['overview', 'contracts', 'payments', 'prozorro', 'orgs', 'org'].includes(route)) return '';
  if (!['', 'sp', 'today', 'portfolio', 'search', 'settings'].includes(route)) return '';
  return null;
}
// The workplace is the UNDP compliance team's: an account not on its list sees how to get in.
function noAccessPage() {
  return [pageHead(t('app.name'), titleGrad(t('na.title1'), t('na.title2'))),
    h('div', { class: 'card pad section' }, h('p', null, t('na.text', { email: (state.user && state.user.email) || '' })),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/settings' }, icon('gear'), t('nav.settings'))))];
}

let keepPlace = false;  // an update in place: the page is not taken to its top
function render() {
  softPending = false; clearTimeout(softTimer); softTimer = 0;
  closeSheet();
  document.documentElement.lang = LANG;
  document.title = t('app.name');
  if (state.user === undefined) { fill(app, h('div', { class: 'boot' }, t('ui.loading'))); return; }
  if (!state.user) { fill(app, loginPage()); return; }
  if (!state.index || (cloud && !state.mine.ready)) { fill(app, h('div', { class: 'boot' }, state.dataError ? [h('b', null, t('err.dataTitle') + ' '), state.dataError] : t('ui.loading'))); return; }
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const route = parts[0] || '';
  // Old addresses lead to their place in the workplace: never to a screen that is gone.
  const to = legacyRoute(route, parts);
  if (to != null && to !== location.hash) { location.replace(to || '#/'); return; }
  navNote(location.hash);
  let page, key = route;
  const team = typeof hasRegistry === 'function' && hasRegistry();
  if (route === 'settings') page = settingsPage();
  else if (typeof REG !== 'undefined' && REG.access === undefined) page = [h('div', { class: 'card empty section' }, t('ui.loading'))];
  else if (!team) { page = noAccessPage(); key = 'home'; }
  else if (route === 'sp' && parts[1]) { page = registryCard(decodeURIComponent(parts[1]), parts[2], parts[3] ? decodeURIComponent(parts[3]) : null); key = 'home'; }
  else if (route === 'tracked' && CID_RX.test(parts[1] || '')) { page = trackedDossier(parts[1]); key = 'home'; }
  else if (route === 'today') page = todayPage(parts[1]);
  else if (route === 'portfolio') page = portfolioPage();
  else if (route === 'search') page = searchPage(parts[1]);
  else { page = registryPage(); key = 'home'; }
  fill(app, shell(key, page));
  // An address may name a place on the page (#/sp/CODE/overview#risks): it opens there.
  const anchor = location.hash.split('#')[2];
  const el = anchor && document.getElementById(anchor);
  if (el && !keepPlace) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
  else if (!keepPlace) window.scrollTo(0, 0);
}

window.addEventListener('hashchange', render);
// Updates that come by themselves (the team's edits, Prozorro, the daily data) are drawn together and
// between the reader's own movements: never under an open list or panel, a field being filled in, a
// pressed button or a page being scrolled. What came meanwhile is drawn as soon as that ends.
let softPending = false, softTimer = 0, movedAt = 0, pressedAt = 0;
const moved = () => { movedAt = performance.now(); };
for (const ev of ['scroll', 'wheel', 'touchmove']) window.addEventListener(ev, moved, { passive: true, capture: true });
window.addEventListener('pointerdown', () => { pressedAt = performance.now(); }, { passive: true, capture: true });
for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, () => { pressedAt = 0; }, { passive: true, capture: true });
// (A press is forgotten after 5 s: the browser's own lists do not always say when it ended.)
const selecting = () => { const s = window.getSelection(); return !!s && !s.isCollapsed && app.contains(s.anchorNode); };
const softBusy = () => !!((pressedAt && performance.now() - pressedAt < 5000) || (movedAt && performance.now() - movedAt < 300)
  || document.querySelector('.sheet, details.menu[open]') || selecting()
  || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)));
function softRender() {
  softPending = true;
  // Nothing to disturb yet: the first picture comes at once.
  if (document.querySelector('.boot') || !app.firstChild) { softDraw(); return; }
  if (!softTimer) softTimer = setTimeout(softTry, 80);
}
function softTry() {
  softTimer = 0;
  if (!softPending) return;
  if (softBusy()) { softTimer = setTimeout(softTry, 200); return; }
  softDraw();
}
// New data on the same page: it stays where the reader is, with the same lists open.
function softDraw() {
  const y = window.scrollY, was = pageState();
  keepPlace = true;
  try { render(); } finally { keepPlace = false; }
  pageRestore(was);
  if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
}
// What the reader has opened on the page: unfolded lists (known by their heading and its number among
// the same ones), tables scrolled sideways, the control in focus.
const foldsOf = () => { const n = {}; return [...app.querySelectorAll('details:not(.menu)')].map((d) => { const s = d.querySelector('summary'), k = d.className + '|' + (s ? s.textContent : '').replace(/\d+/g, '#').slice(0, 120); n[k] = (n[k] || 0) + 1; return [k + '|' + n[k], d]; }); };
const FOCUSABLE = 'a[href], button, summary, tr[tabindex]';
function pageState() {
  const el = document.activeElement, all = el && el !== document.body && app.contains(el) ? [...app.querySelectorAll(FOCUSABLE)] : [];
  return { hash: location.hash, folds: new Map(foldsOf().map(([k, d]) => [k, d.open])), side: [...app.querySelectorAll('.scroll')].map((x) => x.scrollLeft), focus: all.indexOf(el), text: el ? el.textContent : '' };
}
function pageRestore(was) {
  if (was.hash !== location.hash) return;
  for (const [k, d] of foldsOf()) if (was.folds.has(k) && d.open !== was.folds.get(k)) d.open = was.folds.get(k);
  if (was.side.some(Boolean)) [...app.querySelectorAll('.scroll')].forEach((x, i) => { if (was.side[i]) x.scrollLeft = was.side[i]; });
  const el = was.focus >= 0 ? app.querySelectorAll(FOCUSABLE)[was.focus] : null;
  if (el && el.textContent === was.text) el.focus({ preventScroll: true });
}

// Before v0.10 lists were shared: move the user's own contract picks into their list, once.
let migrated = false;
async function migrateOnce() {
  if (migrated || !cloud || !state.user) return;
  migrated = true;
  try {
    const role = (code) => ((state.all.orgs.find((o) => o.edrpou === code) || {}).role || 'buyer');
    const n = await cloud.migrateLegacy(role);
    if (n) toast(t('tr.migrated', { n }));
  } catch (e) { /* nothing to move, or no access: fine */ }
}

async function boot() {
  render();
  loadAll().then(() => { softRender(); }).catch((e) => { state.dataError = e.message; softRender(); });
  try {
    cloud = await import(new URL('cloud.js?v=' + encodeURIComponent(APP.build), document.baseURI).href);
    await cloud.init({
      onUser(user) {
        const was = state.user;
        state.user = user || null;
        if (user) {
          cloud.watchMine((m) => {
            state.mine = m;
            applyScope();
            if (m.ready) migrateOnce();
            if (m.ready && typeof autoTrackSoon === 'function') autoTrackSoon();
            softRender();
          });
          loadDriveState();
          if (typeof registryInit === 'function') registryInit();
          if (!was) setTimeout(showInstallBanner, 1200);
        } else {
          if (typeof REG !== 'undefined') Object.assign(REG, { access: null, rows: new Map(), meta: null });
          state.mine = { orgs: new Map(), tracked: new Map(), shared: new Map(), ready: false };
          applyScope();
          document.querySelectorAll('.install').forEach((n) => n.remove());
        }
        render();
      },
      lang: () => LANG,
    });
  } catch (e) {
    state.cloudError = e.message || String(e);
    state.user = null;
    render();
  }
}

// A fixed scale on phones: no pinch zoom (iOS Safari ignores user-scalable=no); double-tap zoom is
// off through touch-action in style.css.
['gesturestart', 'gesturechange'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));

setupServiceWorker();
boot();

// Pick up a fresh data set without a manual reload.
setInterval(async () => {
  const before = ver();
  try {
    const idx = await getJSON('data/index.json');
    if (idx.generated_at !== before) {
      await loadAll();
      softRender();
    }
  } catch (e) { /* offline or mid-deploy: keep what is shown */ }
}, 10 * 60 * 1000);
