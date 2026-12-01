/* app.js - user interface. Uses XLSX_LITE (files), ITGC (testing logic) and WORKPAPER (Excel workpapers). */
// HOW TO READ THIS FILE (for non-programmers)
// This file is the user interface: the seven steps on the left and the screens you click
// through. It contains no audit rules – those are in engine.js. Each step has a "view..."
// function that draws its screen; buttons call small functions that update "state" (what has
// been loaded, mapped, run and decided so far) and then redraw the screen.
// Steps: 1 Scope → 2 Load evidence → 3 Map & check data → 4 Settings → 5 Run tests →
//        6 Review & export → 7 Evaluate.
// Every screen has the same parts: a heading, a "How this step works" box in plain language,
// the content cards, and a Back / Next bar at the bottom.
// Everything runs inside the browser; no file is ever sent anywhere.
(() => {
  // Helpers for building the screen: "$" finds an element on the page, "h" creates one (a button, a table cell...).
  const $ = s => document.querySelector(s);
  const h = (tag, a = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(a || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'value') e.value = v; else if (k === 'checked') e.checked = v; else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return e;
  };
  // Small line icons (drawn as SVG, so they need no image files and work offline).
  const ICONS = {
    check: '<polyline points="20 6 9 17 4 12"/>', x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>', help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>', lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.2 4.2 7 7M17 17l2.8 2.8M1 12h4M19 12h4M4.2 19.8 7 17M17 7l2.8-2.8"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>', table: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><polyline points="9 14 11 16 15 12"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    star: '<polygon points="12 2 15 9 22 9 16.5 13.5 18.5 21 12 16.5 5.5 21 7.5 13.5 2 9 9 9 12 2"/>',
    right: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>', left: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/><path d="M6.5 17A2.5 2.5 0 0 0 4 19.5 2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  };
  const ico = name => { const s = document.createElement('span'); s.className = 'ico'; s.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[name] || ''}</svg>`; return s; };
  // A small "?" that explains a term when the mouse rests on it.
  const tip = text => h('span', { class: 'tip', 'data-tip': text }, '?');
  // Coloured status labels. The text stays the audit term (e.g. WARNING); the icon and the
  // tooltip explain it in plain words.
  const STATUS = { OK: ['check', 'Everything is fine.'], PASS: ['check', 'The rule is met.'], INFO: ['info', 'For your information – no action needed.'], WARNING: ['alert', 'Please look at this before relying on the results.'], REVIEW: ['help', 'The evidence is unclear – you need to judge this item.'], EXCEPTION: ['x', 'A rule is clearly broken.'], FAIL: ['x', 'This check failed.'], MISSING: ['x', 'Required evidence is missing.'], 'NOT TESTED': ['info', 'The field needed is not in the files – test this attribute manually.'], 'N/A': ['info', 'Not applicable.'] };
  const chip = s => h('span', { class: 'chip ' + s.replace(/[^A-Z]/gi, ''), title: STATUS[s]?.[1] || '' }, STATUS[s] ? ico(STATUS[s][0]) : null, s);
  // Tickmarks per attribute, as in an audit testing table.
  const TICK = { PASS: '✓', EXCEPTION: 'X', REVIEW: '?', 'N/A': 'N/A', 'NOT TESTED': 'N/T' };
  const tick = r => h('span', { class: 'tick ' + r.replace(/[^A-Z]/gi, ''), title: r }, TICK[r] || r);
  // Number formatting: percentages and decimals for the evaluation tables.
  const pct = v => v === null || v === undefined ? '–' : (v * 100).toFixed(1) + '%';
  const num = v => v === null || v === undefined ? '–' : (typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(3) : v);
  // "store" remembers things in this browser (settings, decisions, run history) so they survive
  // closing the page. It is the browser's own local storage – nothing leaves the computer.
  const store = { get(k, d) { try { const v = localStorage.getItem('itgc.' + k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('itgc.' + k, JSON.stringify(v)); } catch { } } };
  // Short pop-up confirmation in the bottom-right corner (e.g. "Workpaper downloaded").
  const toast = text => { const t = h('div', { class: 'toast' }, ico('check'), text); $('#toasts').append(t); setTimeout(() => t.remove(), 3800); };
  // Lets the browser save a file (workpaper, settings, evaluation) to the Downloads folder.
  const download = (name, bytes, type) => { const a = h('a', { href: URL.createObjectURL(new Blob([bytes], { type })), download: name }); document.body.append(a); a.click(); a.remove(); toast(`${name} saved to your Downloads folder`); };
  const XTYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  // Shows a screenshot enlarged in a pop-up window, with its SHA-256 fingerprint.
  const showImage = img => { const close = () => { dlg.close(); dlg.remove(); }; const dlg = h('dialog', { class: 'imgdlg', onclick: e => { if (e.target === dlg) close(); } }, h('div', { class: 'dh' }, h('h3', {}, img.name), h('button', { class: 'btn secondary small', onclick: close }, 'Close')), h('img', { src: `data:${img.mime};base64,${img.b64}`, alt: img.name }), h('p', { class: 'small muted' }, `SHA-256 ${img.sha256}${img.modified ? ` · file date ${img.modified}` : ''}`)); document.body.append(dlg); dlg.showModal(); };
  // Current local date and time, used to stamp runs and workpapers.
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', ' '); }; // local time
  const I = ITGC, CTRL = I.CONTROLS;

  // "state" = everything the app currently knows: the step shown, the loaded files and sheets,
  // the settings, the mapped evidence and data checks, the last run, the auditor's decisions,
  // and the evaluation inputs.
  const state = {
    step: 1, files: [], sheets: {}, images: [], settings: store.get('settings', null) || I.clone(I.DEFAULT_SETTINGS),
    mapped: null, checks: null, run: null, decisions: {}, auditor: store.get('auditor', ''), evalAuto: null, evalManual: null, key: null, manual: null, notes: [],
  };
  // keep any newly added default fields when an older saved settings object is loaded
  // (names like "__proto__" in a settings file are ignored – they could tamper with the program)
  const merge = (d, s) => { if (typeof d !== 'object' || d === null || Array.isArray(d)) return s === undefined ? d : s; const o = { ...d }; for (const k of Object.keys(s || {})) if (!['__proto__', 'constructor', 'prototype'].includes(k)) o[k] = merge(d[k], s[k]); return o; };
  state.settings = merge(I.DEFAULT_SETTINGS, state.settings);
  // Housekeeping: older versions saved decisions per run ("decisions.run-…") and never read them
  // back – client data kept for no purpose. They are deleted when the app starts.
  try { Object.keys(localStorage).filter(k => k.startsWith('itgc.decisions.run-')).forEach(k => localStorage.removeItem(k)); } catch { }
  // Review decisions are saved for the current engagement (client + period) only, so they survive
  // a page reload but are never carried into another client's run.
  const engKey = () => `${state.settings.engagement.client}|${state.settings.period.start}|${state.settings.period.end}`;
  const saveDecisions = () => store.set('decisions', { scope: engKey(), items: state.decisions });
  // Short helpers: save the settings; "scope" = controls ticked in step 1; "needed" = all evidence
  // those controls use; "required" = evidence they cannot run without; "reset" = forget results
  // that are no longer valid after something changed (e.g. a new file means mapping again).
  const saveSettings = () => store.set('settings', state.settings);
  // EFFORT LOG (thesis 2.3.3 and 4.5): active time spent in each step of the app, per engagement.
  // Time counts only while this tab is visible and was used (click, key, scroll) in the last
  // 2 minutes, so a tab left open overnight does not add hours. Work outside the tool (e.g.
  // requesting evidence from the client) is not measured and must be added by the auditor.
  const effort = store.get('effort', { scope: '', ms: {} });
  let lastAct = Date.now();
  ['pointerdown', 'keydown', 'wheel', 'click'].forEach(ev => window.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true, capture: true }));
  setInterval(() => {
    if (document.visibilityState !== 'visible' || Date.now() - lastAct > 120000 || !state.step) return;
    if (effort.scope !== engKey()) { effort.scope = engKey(); effort.ms = {}; }
    effort.ms[state.step] = (effort.ms[state.step] || 0) + 5000; store.set('effort', effort);
  }, 5000);
  const effortMin = steps => steps.reduce((n, k) => n + (effort.ms[k] || 0), 0) / 60000;
  // PASS RE-PERFORMANCE (thesis 4.8): a reproducible sample of PASS items that the auditor
  // inspects again, to show whether PASS results can be relied upon without re-performing all.
  const reperf = store.get('reperform', { scope: '', n: 5, items: {} });
  const saveReperf = () => { reperf.scope = engKey(); store.set('reperform', reperf); };
  // Reproducible "random" order: a hash of the control and record ID (the same run gives the same sample).
  const hashKey = s => { let x = 2166136261; for (const ch of s) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
  const passSample = (r, n) => r.controls.flatMap(c => r.items.filter(i => i.control === c && i.result === 'PASS').sort((p, q) => hashKey(c + '|' + p.record_id) - hashKey(c + '|' + q.record_id)).slice(0, n));
  const scope = () => I.CONTROL_IDS.filter(c => state.settings.controls[c].enabled !== false);
  const needed = () => I.controlEntities(scope());
  const required = () => [...new Set(scope().flatMap(c => I.CONTROL_NEEDS[c]))];
  const reset = (what = 'map') => { if (what === 'map') { state.mapped = null; state.checks = null; } state.run = null; };
  const AREA_ICON = c => c === 'C6' ? 'gear' : (c === 'C4' || c === 'C5') ? 'code' : 'user';

  // The seven steps of the left-hand menu, each with a one-line explanation and an icon.
  const STEPS = [
    [1, 'Scope', 'Choose what to test', 'target'], [2, 'Load evidence', 'Add the client\'s files', 'upload'],
    [3, 'Map & check data', 'Confirm the files were read correctly', 'table'], [4, 'Settings', 'Adjust the rules (optional)', 'sliders'],
    [5, 'Run tests', 'The tool tests every item', 'play'], [6, 'Review & export', 'Decide on flagged items, download workpapers', 'clipboard'],
    [7, 'Evaluate', 'Thesis metrics (optional)', 'chart']];
  // Which steps are finished (shown with a green tick in the menu).
  const doneSteps = () => ({ 1: scope().length > 0, 2: state.files.length > 0, 3: !!state.checks, 4: !!state.checks, 5: !!state.run, 6: !!state.run && Object.keys(state.decisions).length > 0, 7: !!state.evalAuto });
  // "renderNav" draws the menu; "go" opens a step.
  function renderNav() {
    const nav = $('nav'); nav.replaceChildren();
    const done = doneSteps(), n = Object.values(done).filter(Boolean).length;
    nav.append(h('div', { class: 'navhead' }, `Your progress · ${n} of 7`), h('div', { class: 'navprog' }, h('div', { style: `width:${n / 7 * 100}%` })));
    for (const [k, t, sub, icon] of STEPS) {
      const isDone = done[k] && state.step !== k;
      nav.append(h('button', { class: (state.step === k ? 'active ' : '') + (isDone ? 'done' : ''), onclick: () => go(k), title: sub },
        h('span', { class: 'n' }, isDone ? ico('check') : k), h('span', { class: 'tx' }, h('b', {}, t), h('span', {}, sub))));
    }
    nav.append(h('div', { class: 'scope small' }, h('b', {}, 'In scope: '), scope().length ? scope().map(c => h('span', { class: 'pill' }, c)) : 'none'));
  }
  function go(n) { state.step = n; renderNav(); const m = $('main'); m.replaceChildren(); ({ 1: viewScope, 2: viewLoad, 3: viewMap, 4: viewSettings, 5: viewRun, 6: viewReview, 7: viewEval })[n](m); window.scrollTo(0, 0); }

  // ---------- Building blocks used on every screen ----------
  // Page heading: "STEP 2 OF 7", title and a one-sentence explanation.
  const pageHead = (m, n, lead) => m.append(h('div', { class: 'eyebrow' }, `Step ${n} of 7`), h('h2', {}, STEPS[n - 1][1]), h('p', { class: 'lead' }, lead));
  // "How this step works" box with numbered instructions in plain words. It can be folded away;
  // the app remembers that per step.
  const helpBox = (n, items) => {
    const closed = store.get('help.' + n, false);
    const d = h('details', { class: 'help', open: !closed || null, ontoggle: e => store.set('help.' + n, !e.target.open) }, h('summary', {}, ico('book'), 'How this step works'), h('ol', {}, items.map(i => h('li', {}, i))));
    return d;
  };
  // The Back / Next bar at the bottom of the screen. "next" can be disabled with a reason.
  const actionBar = (m, back, next) => {
    const bar = h('div', { class: 'actionbar' });
    if (back) bar.append(h('button', { class: 'btn ghost', onclick: () => go(back) }, ico('left'), 'Back'));
    if (next) {
      const [n, label, ok = true, why = ''] = next;
      bar.append(!ok && why ? h('span', { class: 'hint' }, why) : h('span', { class: 'spacer' }), h('button', { class: 'btn', disabled: !ok || null, onclick: () => go(n) }, `Next: ${label}`, ico('right')));
    }
    m.append(bar);
  };
  const msg = (kind, ...content) => h('div', { class: 'msg ' + kind }, ico({ warn: 'alert', err: 'x', ok: 'check', info: 'info' }[kind]), h('div', {}, ...content));
  // A labelled input field, and a text box that saves its value into the settings.
  const field = (label, input, style) => h('div', { class: 'field', style }, h('label', {}, label), input);
  const txt = (obj, key, onchg, type = 'text') => h('input', { type, value: obj[key] ?? '', onchange: e => { obj[key] = type === 'number' ? +e.target.value : e.target.value; saveSettings(); (onchg || (() => reset('run')))(); } });

  // ---------- Glossary (button in the header) ----------
  const GLOSSARY = [
    ['ITGC', 'IT general controls – controls over IT systems (who gets access, how programs are changed, how batch jobs run) that the financial figures depend on.'],
    ['Control / attribute', 'A control is a rule the company follows, e.g. "new users need approval". The tool checks each control as a few attributes (A, B, C…): separate things that must all be true.'],
    ['Population', 'All items the control applies to in the period, e.g. every user created in 2025. This tool tests all of them – no sampling.'],
    ['Evidence / IPE', 'The files from the client\'s systems (user lists, tickets, logs). Auditors call this "information produced by the entity" and must check it is complete and accurate.'],
    ['C&A', 'Completeness and accuracy – procedures showing that an extract contains all records and correct values (e.g. agree the record count to the system).'],
    ['PASS', 'The rule is met for this item.'],
    ['EXCEPTION', 'The evidence shows the rule was broken (e.g. access approved after the user was created). You confirm it or explain why it is not an exception.'],
    ['REVIEW', 'The evidence is incomplete or unclear (e.g. an approver but no date). The tool does not guess – you look at the item and decide.'],
    ['NOT TESTED (N/T)', 'The information needed is not in the files at all, so the tool could not test that attribute. Test it manually or get a better extract.'],
    ['Workpaper', 'The Excel file documenting the test for the audit file: leadsheet (summary), C&A, population, testing table and exceptions.'],
    ['Mapping', 'Telling the tool which column of your file holds which information (e.g. the column "Requested for" = the user ID). Usually done automatically.'],
    ['Platform preset', 'Typical parameters for one kind of system (SAP, Active Directory, Entra ID, Google Workspace, Bitbucket / GitHub): which roles are privileged, which users are technical, which security settings to test. The rules stay the same; you align the parameters with the client\'s policy.'],
    ['Configuration test (C7)', 'A test of system settings (password length, lockout, MFA, branch protection) against the security policy – one item per setting, from a settings export or a screenshot.'],
    ['Value seen', 'For C7: the value you read yourself in the screenshot or system. The rule then compares it with the requirement – your observation, not the AI\'s reading, supports a PASS.'],
    ['AI proposal', 'Optional. A local language model suggests a decision for a flagged item and explains why. It is recorded next to your decision and never replaces it.'],
    ['Answer key', 'For the thesis experiment only: the list of deviations planted in the synthetic data, used to measure how many the tool finds.'],
  ];
  function setupHeader() {
    $('#logo').append(ico('shield'));
    $('#privacy').append(ico('lock'), h('span', {}, 'Offline · data stays on this computer'));
    $('#glossaryBtn').append(ico('book'), 'Glossary');
    const dlg = $('#glossary');
    dlg.append(h('div', { class: 'dh' }, h('h3', {}, 'Glossary – audit terms in plain words'), h('button', { class: 'btn secondary small', onclick: () => dlg.close() }, 'Close')),
      h('dl', {}, GLOSSARY.flatMap(([t, d]) => [h('dt', {}, t), h('dd', {}, d)])));
    $('#glossaryBtn').addEventListener('click', () => dlg.showModal());
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  }

  // ---------- Step 1: scope ----------
  // Screen 1 – SCOPE: a welcome box with a one-click demo, the engagement details and the list of
  // controls. Ticking only one control means only that control's evidence is requested and only
  // its workpaper is produced.
  function viewScope(m) {
    const S = state.settings, E = S.engagement;
    pageHead(m, 1, 'Choose the control(s) you want to test. You can test just one – the tool then asks only for the evidence that control needs.');
    if (!state.files.length && !state.run) m.append(h('div', { class: 'hero' }, h('div', {},
      h('h3', {}, 'New here? See the whole process in one click'),
      h('p', {}, 'The demo loads a sample company\'s data (FY 2025), tests all seven controls – including the configuration test – and shows you the results. Nothing is sent anywhere.'),
      h('div', { class: 'steps3' }, h('span', {}, h('b', {}, '1'), 'Choose controls'), h('span', {}, h('b', {}, '2'), 'Add files'), h('span', {}, h('b', {}, '3'), 'Run'), h('span', {}, h('b', {}, '4'), 'Review & download'))),
      h('button', { class: 'btn big', onclick: quickDemo }, ico('star'), 'Try the demo')));
    m.append(helpBox(1, ['Fill in the engagement details – they appear on every workpaper.', 'Tick the controls you want to test. Each card shows what is checked and which files are needed.', 'Click "Next" at the bottom to add the files.']));
    m.append(h('div', { class: 'card' }, h('div', { class: 'row', style: 'justify-content:space-between' }, h('h3', {}, 'Engagement'), h('button', { class: 'btn ghost small', onclick: newEngagement, title: 'Deletes all settings, decisions and run history stored in this browser' }, 'Start a new engagement')), h('p', { class: 'sub' }, 'Shown in the header of every workpaper.'), I.periodError(S) ? msg('err', I.periodError(S)) : null, h('div', { class: 'row' },
      field('Client / entity', txt(E, 'client')), field('System in scope', txt(E, 'system')),
      field('Period from', h('input', { type: 'date', value: S.period.start, onchange: e => { S.period.start = e.target.value; saveSettings(); reset(); go(1); } }), 'max-width:180px'),
      field('Period to', h('input', { type: 'date', value: S.period.end, onchange: e => { S.period.end = e.target.value; saveSettings(); reset(); go(1); } }), 'max-width:180px')),
      h('div', { class: 'row', style: 'margin-top:12px' }, field('Prepared by (your name or initials)', h('input', { type: 'text', value: state.auditor, placeholder: 'e.g. J. Smith', oninput: e => { state.auditor = e.target.value; store.set('auditor', state.auditor); } }), 'max-width:280px'),
        field('Reviewer (optional)', txt(E, 'reviewer'), 'max-width:280px'), field('Workpaper reference prefix', txt(E, 'wp_prefix'), 'max-width:220px'))));
    // PLATFORM PRESETS: where the user accounts live and how changes reach production. A preset
    // fills the parameters that differ per system (privileged roles, user types, technical deploy
    // users, configuration requirements); the audit rules stay the same.
    const PL = I.PLATFORMS, pf = S.platform || { identity: 'sap', change: 'sap' };
    const selId = h('select', {}, ...Object.entries(PL.identity).map(([k, v]) => h('option', { value: k, selected: k === pf.identity || null }, v.label)));
    const selCh = h('select', {}, ...Object.entries(PL.change).map(([k, v]) => h('option', { value: k, selected: k === pf.change || null }, v.label)));
    const applyBtn = h('button', { class: 'btn secondary', onclick: () => {
      if (!confirm(`Apply the preset "${PL.identity[selId.value].label}" + "${PL.change[selCh.value].label}"?\n\nThis replaces: in-scope user types, privileged roles, technical deployment users, emergency change types, the change-reference pattern and the configuration requirements (C7). Approver lists, keywords and day limits stay as they are.`)) return;
      state.presetNote = I.applyPreset(S, selId.value, selCh.value); saveSettings(); reset(); go(1); toast('Platform preset applied');
    } }, 'Apply preset');
    m.append(h('div', { class: 'card' }, h('h3', {}, ico('gear'), 'Systems in scope'), h('p', { class: 'sub' }, 'Where do the user accounts live, and how do changes reach production? The preset fills the parameters that differ per system. The audit rules stay the same – align the parameters with the client\'s policy in step 4.'),
      h('div', { class: 'row', style: 'align-items:flex-end' }, field('User accounts (identity platform)', selId, 'max-width:380px'), field('Changes and deployments', selCh, 'max-width:460px'), applyBtn),
      h('p', { class: 'small muted', style: 'margin:8px 0 0' }, `Current preset: ${PL.identity[pf.identity]?.label || '–'} · ${PL.change[pf.change]?.label || '–'}`),
      state.presetNote ? msg('ok', h('b', {}, 'Parameters set by the preset: '), h('ul', {}, state.presetNote.map(x => h('li', {}, x)))) : null));
    const grid = h('div', { class: 'grid2' });
    for (const c of I.CONTROL_IDS) {
      const d = CTRL[c], on = S.controls[c].enabled !== false;
      const ev = [...Object.entries(d.evidence).map(([e, r]) => h('span', { class: 'ev ' + (r.required ? 'req' : 'opt') }, I.ENTITY_LABELS[e] + (r.required ? '' : ' (optional)'))), c === 'C7' ? h('span', { class: 'ev opt' }, 'Screenshots (optional)') : null];
      grid.append(h('label', { class: 'ctlpick' + (on ? ' on' : '') },
        h('input', { type: 'checkbox', checked: on, onchange: e => { S.controls[c].enabled = e.target.checked; saveSettings(); reset(); go(1); } }),
        h('div', {}, h('div', { class: 'ttl' }, `${c} – ${S.controls[c].name || d.name}`), h('div', { class: 'area' }, ico(AREA_ICON(c)), d.area), h('div', { class: 'small', style: 'margin:2px 0 4px' }, h('b', {}, 'Audit judgement: '), d.judgement || '–'),
          h('div', { class: 'small muted' }, d.description),
          h('div', { style: 'margin-top:8px' }, h('span', { class: 'small', style: 'font-weight:600;margin-right:6px' }, 'Files needed:'), ev),
          h('details', {}, h('summary', {}, `What is checked (${d.attributes.length} attribute${d.attributes.length > 1 ? 's' : ''})`), h('ul', { class: 'small', style: 'margin:6px 0 0 18px;padding:0' }, d.attributes.map(a => h('li', {}, h('b', {}, `${a.id}. ${a.name}`), ' – ', a.test)))))));
    }
    m.append(h('div', { class: 'card' }, h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:12px' }, h('div', {}, h('h3', {}, 'Controls to test'), h('p', { class: 'sub', style: 'margin:0' }, `${scope().length} of ${I.CONTROL_IDS.length} selected`)),
      h('div', { class: 'row' }, h('button', { class: 'btn secondary small', onclick: () => { I.CONTROL_IDS.forEach(c => S.controls[c].enabled = true); saveSettings(); reset(); go(1); } }, 'Select all'), h('button', { class: 'btn secondary small', onclick: () => { I.CONTROL_IDS.forEach(c => S.controls[c].enabled = false); saveSettings(); reset(); go(1); } }, 'Clear'))), grid));
    actionBar(m, null, [2, 'Load evidence', scope().length > 0, 'Select at least one control']);
  }
  // NEW ENGAGEMENT: deletes everything this app stored in the browser (settings with client
  // approver lists and mappings, review decisions, run history) and empties the screens, so
  // nothing from one client is carried into the next engagement (confidentiality, GDPR).
  function newEngagement() {
    if (!confirm('Start a new engagement?\n\nThis deletes everything the app stored in this browser: settings and mappings (incl. client approver lists), review decisions and the run history. Export the workpapers and the settings file first if you still need them.')) return;
    try { Object.keys(localStorage).filter(k => k.startsWith('itgc.')).forEach(k => localStorage.removeItem(k)); } catch { }
    effort.ms = {}; effort.scope = ''; reperf.items = {}; reperf.scope = '';
    Object.assign(state, { files: [], sheets: {}, images: [], presetNote: null, settings: I.clone(I.DEFAULT_SETTINGS), mapped: null, checks: null, run: null, decisions: {}, auditor: '', evalAuto: null, evalManual: null, key: null, manual: null, notes: [] });
    go(1); toast('New engagement started – stored data deleted');
  }
  // One-click demo: select all controls, load the built-in demo data, run all tests, show results.
  async function quickDemo() {
    I.CONTROL_IDS.forEach(c => state.settings.controls[c].enabled = true);
    state.settings.mapping = I.clone(I.DEFAULT_SETTINGS.mapping); saveSettings();
    await loadFiles(demoFiles(), true);
    doMap(); go(5); await doRun($('main'));
    toast('Demo finished – these are the results for all seven controls');
  }
  // The built-in demo files: the SAP evidence workbook and an SAP security parameter export (C7).
  const demoFiles = () => [new File([Uint8Array.from(atob(window.DEMO_XLSX_B64), c => c.charCodeAt(0))], 'ITGC_synthetic_evidence_FY2025.xlsx'), ...(window.DEMO_CONFIG_B64 ? [new File([Uint8Array.from(atob(window.DEMO_CONFIG_B64), c => c.charCodeAt(0))], 'SAP_RSPARAM_security_parameters.csv')] : [])];

  // ---------- Step 2: load ----------
  // Reads the files dropped by the user: each file is read (Excel or text), gets a SHA-256
  // fingerprint for the run log, and its sheets are added to the list of loaded sheets.
  // Workbooks with one sheet are named after the file, because exports often all call their sheet
  // "Page 1". Afterwards the evidence is mapped automatically where possible.
  async function loadFiles(fileList, quiet) {
    const errors = []; let n = 0;
    for (const f of fileList) {
      try {
        const buf = await f.arrayBuffer();
        // Screenshots (PNG / JPEG / WebP): kept as pictures for C7 and for attaching to items. They
        // stay in this browser tab only (not saved), and get a SHA-256 fingerprint like every file.
        if (isImage(f.name)) { const img = await readImage(f, buf); state.images = [...state.images.filter(x => x.name !== f.name), img]; state.files = [...state.files.filter(x => x.name !== f.name), { name: f.name, size: f.size, sha256: img.sha256, sheets: {}, image: true }]; n++; continue; }
        const sheets = await XLSX_LITE.readFile(f.name, buf);
        const hash = await I.sha256(buf);
        const old = state.files.find(x => x.name === f.name);
        if (old) Object.keys(old.sheets).forEach(k => delete state.sheets[k]);
        state.files = state.files.filter(x => x.name !== f.name);
        // one-sheet workbooks are named after the file (exports often all call their sheet "Page 1"); clashes get the file name as prefix
        const base = f.name.replace(/\.[^.]+$/, ''), named = {}, list = Object.entries(sheets);
        for (const [k, v] of list) { let key = list.length === 1 ? base : k; if (state.sheets[key]) key = `${base} › ${k}`; named[key] = v; }
        state.files.push({ name: f.name, size: f.size, sha256: hash, sheets: Object.fromEntries(Object.entries(named).map(([k, v]) => [k, v.length])), header: Object.fromEntries(Object.entries(named).map(([k, v]) => [k, v.meta?.headerRow || 1])) });
        Object.assign(state.sheets, named); n++;
      } catch (e) { errors.push(`${f.name}: ${e.message}`); }
    }
    autoMapMissing();
    reset();
    if (quiet) return;
    go(2);
    if (n) toast(`${n} file${n > 1 ? 's' : ''} loaded`);
    if (errors.length) $('main').querySelector('.lead').after(msg('err', h('b', {}, 'Some files could not be read. '), errors.join('; ')));
  }
  // Picture helpers: is the file a screenshot, and read it as base64 text (the form the vision model needs).
  const isImage = name => /\.(png|jpe?g|webp)$/i.test(name);
  async function readImage(f, buf) {
    const bytes = new Uint8Array(buf); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const mime = /\.png$/i.test(f.name) ? 'image/png' : /\.webp$/i.test(f.name) ? 'image/webp' : 'image/jpeg';
    return { name: f.name, mime, b64: btoa(bin), sha256: await I.sha256(buf), size: f.size, modified: f.lastModified ? new Date(f.lastModified).toISOString().slice(0, 16).replace('T', ' ') : '' };
  }
  // Automatic mapping for evidence types whose configured sheet is not among the loaded files
  // (or for all of them when the "Auto-detect" button is pressed). Uses engine.autoMap, which
  // recognises columns by their usual names. The result is shown to the auditor as a message.
  function autoMapMissing(force) {
    const S = state.settings, ents = needed().filter(e => force || !Object.keys(state.sheets).some(s => s.toUpperCase() === String(S.mapping[e]?.sheet || '').toUpperCase()));
    if (!ents.length) return;
    const taken = force ? [] : Object.keys(state.sheets).filter(s => needed().some(e => !ents.includes(e) && s.toUpperCase() === String(S.mapping[e]?.sheet || '').toUpperCase()));
    const r = I.autoMap(state.sheets, S, ents, taken);
    state.notes = [];
    for (const [e, mp] of Object.entries(r.mapping)) {
      S.mapping[e] = { sheet: mp.sheet, fields: { ...Object.fromEntries(Object.keys(I.ENTITIES[e].fields).map(f => [f, ''])), ...mp.fields }, ...(mp.wide ? { wide: true } : {}) };
      state.notes.push(mp.wide ? `${I.ENTITY_LABELS[e]} → "${mp.sheet}" (wide export: one column per setting)` : `${I.ENTITY_LABELS[e]} → "${mp.sheet}" (${Object.keys(mp.fields).length} of ${Object.keys(I.ENTITIES[e].fields).length} fields recognised)`);
    }
    saveSettings();
  }
  // For the checklist: is this evidence type mapped to a loaded sheet, and how many rows does it have?
  function evidenceStatus(e) {
    const mp = state.settings.mapping[e], s = Object.keys(state.sheets).find(x => x.toUpperCase() === String(mp?.sheet || '').toUpperCase());
    return s ? { ok: true, sheet: s, n: state.sheets[s].length } : { ok: false };
  }
  // Screen 2 – LOAD EVIDENCE: a checklist of the files the selected controls need (with their
  // typical source and status), the upload area, the demo data link, and the loaded files.
  function viewLoad(m) {
    pageHead(m, 2, 'Add the files exported from the client\'s systems. The tool recognises the usual SAP, Active Directory, Entra ID, Google Workspace, Workday, ServiceNow, Jira, Bitbucket / GitHub and Azure Data Factory exports by their column names.');
    m.append(helpBox(2, ['Look at the checklist: it shows which files the selected controls need.', 'Drag the files into the upload area (Excel, CSV or text exports, and screenshots as PNG / JPEG – several at once is fine).', 'Each item in the checklist turns green when a matching file is found. Optional items can stay empty.']));
    const req = new Set(required());
    const missing = needed().filter(e => req.has(e) && !evidenceStatus(e).ok);
    const t = h('table', {}, h('tr', {}, h('th', {}, 'File needed'), h('th', {}, 'Used for'), h('th', {}, 'Where it usually comes from'), h('th', {}, 'Status')));
    for (const e of needed()) {
      const st = evidenceStatus(e), users = scope().filter(c => CTRL[c].evidence[e]);
      t.append(h('tr', {}, h('td', {}, h('b', {}, I.ENTITY_LABELS[e]), req.has(e) ? '' : h('span', { class: 'muted small' }, ' (optional)')), h('td', {}, users.join(', ')), h('td', { class: 'small muted' }, I.ENTITIES[e].source),
        h('td', {}, st.ok ? h('span', {}, chip('OK'), h('span', { class: 'small muted' }, ` "${st.sheet}" · ${st.n} rows`)) : chip(req.has(e) ? 'MISSING' : 'INFO'))));
    }
    if (scope().includes('C7')) t.append(h('tr', {}, h('td', {}, h('b', {}, 'Screenshots of settings'), h('span', { class: 'muted small' }, ' (optional)')), h('td', {}, 'C7'), h('td', { class: 'small muted' }, 'Dated screenshots of password / MFA / branch-protection settings, taken by or in front of the auditor'),
      h('td', {}, state.images.length ? h('span', {}, chip('OK'), h('span', { class: 'small muted' }, ` ${state.images.length} screenshot(s)`)) : chip('INFO'))));
    m.append(h('div', { class: 'card' }, h('h3', {}, ico('clipboard'), `Checklist for ${scope().join(', ')}`), h('p', { class: 'sub' }, missing.length ? `${missing.length} required file${missing.length > 1 ? 's' : ''} still missing.` : 'All required files are here.'), h('div', { class: 'tablewrap' }, t)));
    const input = h('input', { type: 'file', multiple: true, accept: '.xlsx,.csv,.txt,.tsv,.png,.jpg,.jpeg,.webp', style: 'display:none', onchange: e => loadFiles(e.target.files) });
    const drop = h('div', { class: 'drop' }, h('div', { class: 'big-ico' }, ico('upload')), h('h4', {}, 'Drag your files here'), h('p', {}, 'Excel (.xlsx), CSV or text exports, screenshots (.png, .jpg) · files never leave this computer'), h('button', { class: 'btn', onclick: () => input.click() }, ico('file'), 'Choose files'), input);
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); loadFiles(e.dataTransfer.files); });
    const card = h('div', { class: 'card' }, drop);
    if (window.DEMO_XLSX_B64) card.append(h('p', { class: 'demo-line' }, 'No files at hand? ', h('a', { href: '#', onclick: async e => { e.preventDefault(); state.settings.mapping = I.clone(I.DEFAULT_SETTINGS.mapping); await loadFiles(demoFiles()); } }, 'Load the synthetic demo dataset (FY 2025)'), '.'));
    m.append(card);
    if (state.notes.length) m.append(msg('ok', h('b', {}, 'Files recognised automatically. '), 'You can check the details in the next step.', h('ul', {}, state.notes.map(n => h('li', {}, n)))));
    if (state.files.length) {
      const ft = h('table', {}, h('tr', {}, h('th', {}, 'File'), h('th', {}, 'Content (records)'), h('th', {}, h('span', {}, 'Fingerprint', tip('A SHA-256 code that identifies this exact file. It is recorded in the run log and the workpaper, so it can later be proven which file was tested.')))));
      for (const f of state.files) { const img = f.image ? state.images.find(x => x.name === f.name) : null; ft.append(h('tr', {}, h('td', {}, h('span', { style: 'display:inline-flex;gap:6px;align-items:center' }, ico('file'), f.name)), h('td', {}, img ? h('span', { class: 'shotline' }, h('img', { class: 'thumb', src: `data:${img.mime};base64,${img.b64}`, alt: f.name, title: 'Click to enlarge', onclick: () => showImage(img) }), 'Screenshot') : Object.entries(f.sheets).map(([k, v]) => `${k} (${v})`).join(', ')), h('td', { class: 'small muted' }, f.sha256.slice(0, 16) + '…'))); }
      m.append(h('div', { class: 'card' }, h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:10px' }, h('h3', {}, 'Loaded files'), h('button', { class: 'btn secondary small', onclick: () => { state.files = []; state.sheets = {}; state.images = []; state.notes = []; reset(); go(2); } }, 'Clear all')), h('div', { class: 'tablewrap' }, ft)));
    }
    actionBar(m, 1, [3, 'Check the data', state.files.length > 0, 'Add at least one file']);
  }

  // ---------- Step 3: mapping and data checks ----------
  // Maps the loaded sheets to evidence records (engine.mapEntities) and runs the data checks (engine.dataChecks).
  function doMap() {
    const only = needed();
    state.mapped = I.mapEntities(state.sheets, state.settings, only);
    state.checks = I.dataChecks(state.mapped.entities, state.settings, { ...state.mapped, only, required: required() });
    state.run = null;
  }
  // Screen 3 – MAP & CHECK DATA: a summary at the top, then for each evidence type which sheet and
  // columns are used (folded away when everything is fine), then the completeness and accuracy
  // checks – the ones that need attention first, all of them in a folded table.
  function viewMap(m) {
    pageHead(m, 3, 'Check that the tool read your files correctly before testing. In most cases everything is recognised automatically and you only need to read the points marked for attention.');
    if (!state.files.length) { m.append(msg('warn', 'No files yet. ', h('a', { href: '#', onclick: e => { e.preventDefault(); go(2); } }, 'Go to step 2 to add them.'))); actionBar(m, 2, null); return; }
    if (!state.checks) doMap();
    m.append(helpBox(3, ['Read the summary below. Green means every file was recognised.', 'Read each point under "Needs your attention" – these are things an auditor should look at (e.g. duplicate tickets, missing columns).', 'Only if a file was recognised wrongly: open it under "Columns used" and pick the right sheet or column.']));
    const sheetNames = Object.keys(state.sheets), S = state.settings, req = new Set(required());
    const boxes = [], probs = [];
    for (const ent of needed()) {
      const def = I.ENTITIES[ent], mp = S.mapping[ent] || (S.mapping[ent] = { sheet: '', fields: {} });
      const sName = sheetNames.find(s => s.toUpperCase() === (mp.sheet || '').toUpperCase());
      const cols = sName ? (state.sheets[sName].meta?.columns || Object.keys(state.sheets[sName][0] || {})) : [];
      // Fields this evidence must have for the selected controls, and which attributes (e.g. C1.D) use each field.
      const reqFields = new Set(scope().flatMap(c => CTRL[c].evidence[ent]?.fields || []));
      const usedBy = f => scope().flatMap(c => CTRL[c].attributes.filter(a => a.needs.some(n => n.split('|').includes(ent + '.' + f))).map(a => `${c}.${a.id}`));
      // Choosing another sheet re-runs the automatic column matching for that sheet only.
      const sel = h('select', { onchange: e => { mp.sheet = e.target.value; const r = I.autoMap({ [mp.sheet]: state.sheets[mp.sheet] }, S, [ent]); mp.fields = r.mapping[ent]?.fields || {}; if (r.mapping[ent]?.wide) mp.wide = true; else delete mp.wide; saveSettings(); reset(); go(3); } }, h('option', { value: '' }, '– not available –'), ...sheetNames.map(s => h('option', { value: s, selected: s === sName || null }, `${s} (${state.sheets[s].length} rows)`)));
      // If the header row was detected wrongly, the auditor can type the correct row number here.
      const hdr = sName ? h('input', { type: 'number', min: 1, value: state.sheets[sName].meta?.headerRow || 1, style: 'max-width:90px', onchange: e => { const raw = state.sheets[sName].meta?.raw; if (raw) { state.sheets[sName] = XLSX_LITE.toObjects(raw, Math.max(0, +e.target.value - 1)); reset(); go(3); } } }) : null;
      const ok = sName && (mp.wide || [...reqFields].every(f => cols.length && I.blank(mp.fields[f]) === false));
      if (!ok && req.has(ent)) probs.push(def.label);
      const found = Object.keys(def.fields).filter(f => !I.blank(mp.fields?.[f]) && cols.length).length;
      const det = h('details', { class: 'mapbox', open: (!ok && req.has(ent)) || null }, h('summary', {}, ico(ok ? 'check' : 'alert'), h('b', {}, def.label), h('span', { class: 'sheet' }, sName ? (mp.wide ? `from "${sName}" · wide export (${cols.length} settings)` : `from "${sName}" · ${found} of ${Object.keys(def.fields).length} fields`) : 'no file chosen'), req.has(ent) ? '' : h('span', { class: 'small muted' }, '(optional)'), chip(ok ? 'OK' : req.has(ent) ? 'MISSING' : 'INFO')));
      const g = h('div', { class: 'row', style: 'margin:4px 0 12px;align-items:flex-end' }, field('Which file / sheet holds this?', sel, 'max-width:360px'), hdr ? field('Header row', hdr, 'max-width:120px;min-width:100px') : null, hdr ? tip('The row that contains the column names. Usually detected automatically; change it only if the column names below look wrong.') : null);
      const fg = h('div', { class: 'fgrid' });
      for (const [f, fd] of Object.entries(def.fields)) {
        const u = usedBy(f), star = reqFields.has(f) ? ' *' : '';
        const cur = mp.fields?.[f] || '';
        const input = cols.length ? h('select', { onchange: e => { mp.fields = mp.fields || {}; mp.fields[f] = e.target.value; saveSettings(); reset(); } }, h('option', { value: '' }, '– not in this file –'), ...cols.map(c => h('option', { value: c, selected: c.toUpperCase() === cur.toUpperCase() || null }, c)), ...(cur.includes('+') ? [h('option', { value: cur, selected: true }, cur)] : []))
          : h('input', { type: 'text', value: cur, onchange: e => { mp.fields = mp.fields || {}; mp.fields[f] = e.target.value; saveSettings(); reset(); } });
        const byAI = mp.ai?.[f] && mp.ai[f].column === cur ? h('span', { class: 'aitag', title: `Proposed by the language model (${mp.ai[f].confidence} confidence) – check it` }, 'AI') : null;
        fg.append(h('div', { class: 'field' }, h('label', {}, fd.label + star, byAI, u.length ? h('span', { class: 'muted', style: 'font-weight:400' }, ' · used by ' + u.join(', ')) : ''), input));
      }
      // AI-assisted mapping (optional, thesis 3.8): proposes columns for fields not yet mapped.
      const aiBtn = sName && !mp.wide ? h('button', { class: 'btn ghost small', onclick: async e => {
        const ai = S.ai, b = e.currentTarget;
        if (!ai.url || !ai.model) { alert('Set up the language model first (Settings → Written notes, screenshots and AI support).'); return; }
        let ext = false; if (!I.isLocalUrl(ai.url)) { if (!confirm(`The model address ${ai.url} is NOT on this computer. Column names and three example values per column would be sent there. Continue only with synthetic data or with approval.`)) return; ext = true; }
        b.disabled = true; b.textContent = 'Asking the model…';
        const r = await I.aiMapColumns(ent, state.sheets[sName], ai, { current: mp.fields || {}, allowExternalAI: ext });
        if (!r.ok) { alert(r.error); go(3); return; }
        const n = Object.keys(r.proposals).length;
        mp.fields = mp.fields || {}; mp.ai = mp.ai || {};
        for (const [f, p] of Object.entries(r.proposals)) { mp.fields[f] = p.column; mp.ai[f] = { ...p, model: r.model }; }
        saveSettings(); reset(); go(3);
        toast(n ? `AI proposed ${n} column(s) – marked "AI", check each one` : 'The model found no further matching columns');
      } }, ico('help'), 'Suggest columns with AI') : null;
      det.append(h('div', { class: 'inner' }, g, aiBtn ? h('div', { class: 'row', style: 'margin:-4px 0 10px' }, aiBtn, h('span', { class: 'small muted' }, 'For exports the tool does not recognise: a language model proposes columns for the fields not yet mapped. You check each one.')) : null, mp.wide ? msg('info', h('b', {}, 'Wide export: '), 'each column is one setting (e.g. MinPasswordLength) and the row below holds its value. Recognised automatically – no columns to choose.') : fg, h('p', { class: 'small muted', style: 'margin:10px 0 0' }, '* needed for the control to run. Without an optional field, the attributes that use it are marked NOT TESTED.')));
      boxes.push(det);
    }
    const warn = state.mapped.issues.filter(i => i.level !== 'info');
    const attention = state.checks.filter(c => c.Status === 'WARNING' || c.Status === 'FAIL' || c.Status === 'MISSING');
    // Summary banner: green when everything is fine, amber when there are points to read, red when files are missing.
    const kind = probs.length ? 'bad' : attention.length ? 'attn' : 'good';
    m.append(h('div', { class: 'summary-banner ' + kind }, h('div', { class: 'big-ico' }, ico(kind === 'good' ? 'check' : kind === 'bad' ? 'x' : 'alert')),
      h('div', {}, h('h3', {}, kind === 'bad' ? `Not ready: ${probs.join(', ')} not recognised` : kind === 'attn' ? `Files recognised – ${attention.length} point${attention.length > 1 ? 's' : ''} need${attention.length > 1 ? '' : 's'} your attention` : 'All files recognised – no problems found'),
        h('p', {}, kind === 'bad' ? 'Choose the right file below, or go back and add it.' : 'You can continue to testing. The checks below are also copied into the workpaper (C&A sheet).'))));
    if (warn.length) m.append(...warn.map(i => msg('warn', i.text)));
    if (attention.length) {
      const t = h('table', {}, h('tr', {}, h('th', {}, 'File'), h('th', {}, 'What was checked'), h('th', {}, 'Status'), h('th', {}, 'What it means')));
      for (const c of attention) t.append(h('tr', {}, h('td', {}, c.Evidence), h('td', {}, c.Check), h('td', {}, chip(c.Status)), h('td', {}, c.Detail)));
      m.append(h('div', { class: 'card' }, h('h3', {}, ico('alert'), 'Needs your attention', tip('Investigate each point before relying on the results, e.g. ask the client about duplicates or confirm the excluded lines are not real records. Document your conclusion on the C&A sheet of the workpaper.')), h('p', { class: 'sub' }, 'Not necessarily errors – but an auditor should look at them.'), h('div', { class: 'tablewrap' }, t)));
    }
    const cnt = s => state.checks.filter(c => c.Status === s).length;
    const all = h('table', {}, h('tr', {}, h('th', {}, 'File'), h('th', {}, 'Check'), h('th', {}, 'Status'), h('th', {}, 'Detail')));
    for (const c of state.checks) all.append(h('tr', {}, h('td', {}, c.Evidence), h('td', {}, c.Check), h('td', {}, chip(c.Status)), h('td', {}, c.Detail)));
    m.append(h('div', { class: 'card' }, h('h3', {}, ico('shield'), 'Completeness and accuracy checks', tip('The client\'s files are "information produced by the entity" (IPE). These automatic checks support your completeness and accuracy (C&A) work: record counts, duplicates, unreadable dates, period coverage, and the values found in status fields.')),
      h('div', { class: 'counts' }, ['OK', 'INFO', 'WARNING', 'FAIL', 'MISSING'].filter(cnt).map(s => h('span', {}, chip(s), h('span', { class: 'small muted' }, ` ${cnt(s)}`)))),
      h('details', {}, h('summary', {}, `Show all ${state.checks.length} checks`), h('div', { class: 'scroll', style: 'margin-top:10px' }, all))));
    m.append(h('div', { class: 'card' }, h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:12px' }, h('div', {}, h('h3', {}, ico('table'), 'Columns used'), h('p', { class: 'sub', style: 'margin:0' }, 'Which file and which columns the tool uses for each type of evidence. Open one only if something looks wrong.')),
      h('div', { class: 'row' }, h('button', { class: 'btn secondary small', onclick: () => { autoMapMissing(true); reset(); go(3); toast('Columns detected again'); } }, 'Auto-detect again'), h('button', { class: 'btn secondary small', onclick: () => { doMap(); go(3); toast('Checks updated'); } }, 'Re-run checks'))), boxes));
    actionBar(m, 2, [5, 'Run the tests', !probs.length, 'Some required files are not recognised']);
  }

  // ---------- Step 4: settings ----------
  // Input helpers for the settings screen: comma-separated lists, numbers, text and longer text.
  const listIn = (obj, key, label) => h('div', { class: 'field' }, h('label', {}, label, h('span', { class: 'muted', style: 'font-weight:400' }, ' (separate with commas)')), h('input', { type: 'text', value: (obj[key] || []).join(', '), onchange: e => { obj[key] = e.target.value.split(',').map(x => x.trim()).filter(Boolean); saveSettings(); reset('run'); } }));
  const numIn = (obj, key, label) => field(label, txt(obj, key, null, 'number'), 'max-width:240px');
  const txtIn = (obj, key, label, type = 'text') => field(label, txt(obj, key, null, type));
  const area = (obj, key, label) => field(label, h('textarea', { onchange: e => { obj[key] = e.target.value; saveSettings(); } }, obj[key] || ''));
  // C7 REQUIREMENTS EDITOR: one line per setting – name, other names it may have in exports and
  // screenshots, the comparison and the required value. Prefilled by the platform preset; the
  // auditor aligns it with the client's security policy.
  function reqEditor(cfg) {
    const OPS = [['>=', 'at least'], ['<=', 'at most'], ['=', 'equal to'], ['between', 'between (a..b)'], ['yes', 'must be on (Yes)'], ['no', 'must be off (No)']];
    const box = h('div', { class: 'reqed', style: 'grid-column:1/-1' });
    const draw = () => {
      const t = h('table', {}, h('tr', {}, ...['Setting', 'Also called (exports / screens)', 'Requirement', 'Value', ''].map(x => h('th', {}, x))));
      (cfg.requirements || []).forEach((r, i) => {
        const chg = () => { saveSettings(); reset('run'); };
        t.append(h('tr', {}, h('td', {}, h('input', { type: 'text', value: r.setting, onchange: e => { r.setting = e.target.value.trim(); chg(); } })),
          h('td', {}, h('input', { type: 'text', value: (r.aliases || []).join(', '), onchange: e => { r.aliases = e.target.value.split(',').map(x => x.trim()).filter(Boolean); chg(); } })),
          h('td', {}, h('select', { onchange: e => { r.op = e.target.value; chg(); draw(); } }, ...OPS.map(([v, l]) => h('option', { value: v, selected: r.op === v || null }, l)))),
          h('td', {}, r.op === 'yes' || r.op === 'no' ? h('span', { class: 'muted small' }, '–') : h('input', { type: 'text', value: r.expected, style: 'max-width:110px', placeholder: r.op === 'between' ? '1..5' : '8', onchange: e => { r.expected = e.target.value.trim(); chg(); } })),
          h('td', {}, h('button', { class: 'btn ghost small', onclick: () => { cfg.requirements.splice(i, 1); chg(); draw(); } }, 'Remove'))));
      });
      box.replaceChildren(h('label', {}, 'Configuration requirements (one item each; align with the client\'s security policy)'), h('div', { class: 'tablewrap' }, t),
        h('button', { class: 'btn secondary small', style: 'margin-top:8px', onclick: () => { (cfg.requirements = cfg.requirements || []).push({ setting: '', aliases: [], op: '>=', expected: '' }); saveSettings(); draw(); } }, '+ Add a setting'));
    };
    draw();
    return box;
  }
  // Screen 4 – SETTINGS: the parameters of each control in scope (e.g. authorised approvers,
  // maximum days, keyword lists), the leadsheet texts, the free-text assessment method
  // (keywords or AI), the date format, and saving/loading the settings file.
  function viewSettings(m) {
    const S = state.settings, C = S.controls;
    pageHead(m, 4, 'Adapt the rules to the client\'s control description. This step is optional – the defaults work for the demo data.');
    m.append(helpBox(4, ['Check the parameters of each control, e.g. who is allowed to approve access, or how many days a leaver\'s account may stay active.', 'Open "Leadsheet information" to enter the client\'s own control ID, owner and description – they are printed on the workpaper.', 'Save the settings to a file to keep them with the audit documentation.']));
    // Which parameter fields are shown for each control.
    const P = {
      C1: () => [listIn(C.C1, 'authorised_approvers', 'Who may approve new access (empty = anyone except the creator)'), listIn(C.C1, 'approved_status', 'Ticket status that means "approved"'), listIn(C.C1, 'user_types', 'User types in scope (A = dialog)'), listIn(C.C1.approval_text, 'positive', 'Comment words that suggest an approval (no approver field → REVIEW)'), listIn(C.C1.approval_text, 'negative', 'Comment words that do not count as approval')],
      C2: () => [numIn(C.C2, 'max_days', 'Maximum days from leaving to account lock'), field('Days counted as', h('select', { onchange: e => { C.C2.day_basis = e.target.value; saveSettings(); reset('run'); } }, h('option', { value: 'calendar', selected: C.C2.day_basis !== 'business' || null }, 'Calendar days'), h('option', { value: 'business', selected: C.C2.day_basis === 'business' || null }, 'Business days (Mon–Fri, minus public holidays)')), 'max-width:320px'), listIn(C.C2, 'holidays', 'Public holidays for business-day counting (YYYY-MM-DD)'), listIn(C.C2, 'lock_events', 'Lock history: words meaning "locked"'), listIn(C.C2, 'unlock_events', 'Lock history: words meaning "unlocked"')],
      C3: () => [listIn(C.C3, 'privileged_profiles', 'Profiles / roles that count as privileged'), listIn(C.C3, 'user_types', 'User types in scope')],
      C4: () => [listIn(C.C4, 'emergency_types', 'Change types that are emergency changes'), numIn(C.C4, 'emergency_max_days', 'Emergency change: max. days from deployment to post-approval (0 = not checked)'), txtIn(C.C4, 'ref_pattern', 'Pattern of a change number / Jira key in descriptions and PR titles (advanced)'), listIn(S.deployments, 'deployed_states', 'States that mean merged / deployed (C4, C5; only if the export has a state)'), listIn(S.deployments, 'production_targets', 'Production branches / environments (C4, C5; only if the export has a target)'), listIn(C.C4.text, 'positive', 'Words that show business testing'), listIn(C.C4.text, 'negative', 'Words that show missing testing')],
      C5: () => [listIn(C.C5, 'technical_import_users', 'Technical deployment users, e.g. TMSADM, pipeline accounts (sent to review unless independently approved)')],
      C7: () => [reqEditor(C.C7)],
      C6: () => [listIn(C.C6, 'failed_status', 'Job status that means "failed"'), listIn(C.C6, 'closed_status', 'Incident status that means "resolved"'), numIn(C.C6, 'link_days', 'Days to link an incident by job name'), listIn(C.C6.text, 'positive', 'Words that show a real fix'), listIn(C.C6.text, 'negative', 'Words that show no real fix')],
    };
    const card = h('div', { class: 'card' }, h('h3', {}, ico('sliders'), 'Rules per control'), h('p', { class: 'sub' }, 'Only the controls you selected in step 1 are shown.'));
    for (const c of scope()) {
      const wp = C[c].wp;
      card.append(h('div', { class: 'ctl' }, h('h4', {}, ico(AREA_ICON(c)), `${c} – ${C[c].name}`), h('div', { class: 'fgrid' }, ...P[c]()),
        h('details', { style: 'margin-top:12px' }, h('summary', {}, 'Leadsheet information (client\'s control description)'),
          h('div', { class: 'fgrid', style: 'margin-top:10px' }, txtIn(C[c], 'name', 'Control name'), txtIn(wp, 'ref', 'Client control ID'), txtIn(wp, 'owner', 'Control owner'), txtIn(wp, 'frequency', 'Frequency'), txtIn(wp, 'type', 'Type (preventive / detective)'), txtIn(wp, 'nature', 'Nature (manual / automated)'), txtIn(wp, 'key', 'Key control')),
          h('div', { class: 'row', style: 'margin-top:10px' }, area(wp, 'description', 'Control description'), area(wp, 'risk', 'Risk addressed')))));
    }
    if (!scope().length) card.append(h('p', { class: 'muted' }, 'No controls selected.'));
    m.append(card);
    const ai = S.ai, aiBox = h('div', {});
    // The AI section: provider, address, model, number of repeated runs, and a "Test connection" button.
    const drawAi = () => {
      const chk = (key, label, sub) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!ai[key], style: 'width:auto', onchange: e => { ai[key] = e.target.checked; saveSettings(); if (key !== 'assist') reset('run'); drawAi(); } }), h('span', {}, h('b', {}, label), h('span', { class: 'small muted' }, ' – ' + sub)));
      aiBox.replaceChildren(h('div', { class: 'row' }, field('How should written notes (test evidence, incident resolutions) be judged?', h('select', { onchange: e => { ai.mode = e.target.value; saveSettings(); reset('run'); drawAi(); } }, h('option', { value: 'keywords', selected: ai.mode === 'keywords' || null }, 'Keyword rules – simple and transparent (recommended)'), h('option', { value: 'llm', selected: ai.mode === 'llm' || null }, 'Language model (AI) – needs a local AI installed')), 'max-width:520px')),
        h('div', { style: 'margin-top:10px;display:grid;gap:6px' },
          chk('vision', 'Read screenshots with a vision model (C7)', 'the model only READS the values; a rule compares them and you confirm every value it read'),
          chk('assist', 'Offer AI judgement proposals on the Review screen', 'a proposal next to your decision, never applied automatically')));
      if (ai.mode === 'llm' || ai.vision || ai.assist) {
        const res = h('span', { class: 'small' });
        aiBox.append(h('div', { class: 'fgrid', style: 'margin-top:12px' },
          field('Provider', h('select', { onchange: e => { ai.provider = e.target.value; saveSettings(); } }, h('option', { value: 'ollama', selected: ai.provider === 'ollama' || null }, 'Ollama (local)'), h('option', { value: 'openai', selected: ai.provider === 'openai' || null }, 'OpenAI-compatible API'))),
          field('Address', txt(ai, 'url', () => { reset('run'); drawAi(); })), txtIn(ai, 'model', 'Text model name'), txtIn(ai, 'vision_model', 'Vision model name (screenshots)'), txtIn(ai, 'api_key', 'API key (if needed)', 'password'), numIn(ai, 'runs', 'Repeat each check (runs)')),
          h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'btn secondary', onclick: async () => { res.textContent = 'Testing…'; const r = await I.llmCheck('C4', 'UAT passed, sign-off by key user attached.', ai); res.textContent = r.source === 'llm-error' ? '✗ ' + r.reason : `✓ Model answered: ${r.label} – ${r.reason}`; } }, 'Test connection'), res),
          I.isLocalUrl(ai.url) ? null : msg('err', h('b', {}, 'This address is not on this computer. '), 'The evidence texts would leave your computer. The run asks for your explicit confirmation and records it in the run log and workpaper.'),
          msg('warn', 'Confidentiality: with a cloud API the ticket texts leave your computer. Use a local model (Ollama) for real client data, or only use synthetic data. With Ollama, start it with the environment variable OLLAMA_ORIGINS=* so this page may call it (see the guide).'));
      }
    };
    drawAi();
    m.append(h('div', { class: 'card' }, h('h3', {}, ico('file'), 'Written notes, screenshots and AI support'), h('p', { class: 'sub' }, 'Some attributes depend on text ("UAT passed, sign-off attached") or on screenshots. Keyword rules work without AI. A local language model can read texts and screenshots and propose judgements – unclear or unconfirmed results always go to you for review.'), aiBox,
      h('div', { style: 'margin-top:12px' }, listIn(S, 'negation_words', 'Negation words – positive wording plus one of these (e.g. "UAT not performed") goes to REVIEW'))));
    m.append(h('div', { class: 'card' }, h('h3', {}, ico('table'), 'Date format'), h('div', { class: 'row' }, field('Dates like 03/04/2025 mean…', h('select', { onchange: e => { S.date_order = e.target.value; saveSettings(); reset(); } }, ...[['auto', 'Detect automatically (default: day/month)'], ['DMY', 'Day/month/year (Europe)'], ['MDY', 'Month/day/year (US)']].map(([v, t]) => h('option', { value: v, selected: S.date_order === v || null }, t))), 'max-width:380px'))));
    const fin = h('input', { type: 'file', accept: '.json', style: 'display:none', onchange: async e => { try { state.settings = merge(I.DEFAULT_SETTINGS, JSON.parse(await e.target.files[0].text())); saveSettings(); reset(); go(4); toast('Settings loaded'); } catch (err) { alert('Not a valid settings file: ' + err.message); } } });
    m.append(h('div', { class: 'card' }, h('h3', {}, ico('download'), 'Settings file'), h('p', { class: 'sub' }, 'Keep the settings with the audit documentation, or reuse them next year.'), h('div', { class: 'row' },
      h('button', { class: 'btn secondary', onclick: () => { const s = I.clone(state.settings); s.ai.api_key = ''; download('itgc_settings.json', JSON.stringify(s, null, 2), 'application/json'); } }, 'Save settings to file'),
      h('button', { class: 'btn secondary', onclick: () => fin.click() }, 'Load settings from file'), fin,
      h('button', { class: 'btn ghost', onclick: () => { if (confirm('Reset all settings and mappings to the defaults?')) { state.settings = I.clone(I.DEFAULT_SETTINGS); saveSettings(); reset(); go(4); toast('Settings reset'); } } }, 'Reset to defaults'))));
    actionBar(m, 3, [5, 'Run the tests']);
  }

  // ---------- Step 5: run ----------
  // RUN: executes the control tests (engine.runControls) on the mapped evidence, shows a progress
  // bar while free texts are assessed, then writes a run log entry (run ID, time, auditor, tool
  // version, settings fingerprint, file fingerprints, results fingerprint, counts, run time).
  async function doRun(m) {
    if (!state.checks) doMap();
    const S = state.settings;
    // Safety stops before testing: the audit period must be valid, and evidence texts may only go
    // to a language model outside this computer after the auditor's explicit confirmation.
    const pErr = I.periodError(S);
    if (pErr) { alert(pErr); go(1); return; }
    let external = false;
    const visionUse = S.ai.vision && state.images.length && scope().includes('C7');
    if ((S.ai.mode === 'llm' || visionUse) && !I.isLocalUrl(S.ai.url)) {
      if (!confirm(`The language model address ${S.ai.url} is NOT on this computer.\n\nThe written notes in the evidence (test evidence, incident resolutions)${visionUse ? ' and the screenshots' : ''} would be sent to that service. Continue only with synthetic data, or with the client's written approval and your firm's approval of the service.\n\nSend the texts?`)) return;
      external = true;
    }
    const bar = h('div'), prog = h('div', { class: 'progress' }, bar), note = h('p', { class: 'small muted', style: 'margin:0' }, 'Testing…');
    const box = h('div', { class: 'card' }, h('h3', {}, 'Testing in progress'), note, prog);
    const anchor = m.querySelector('.runbox')?.closest('.card');
    if (anchor) anchor.after(box); else m.append(box);
    const t0 = performance.now();
    // Values the auditor recorded as "Value seen" for C7 settings (kept with the decisions) are
    // given to the run, so they are judged again by the rule and stay after a re-run.
    const storedDec = store.get('decisions', null);
    const observed = Object.fromEntries(Object.entries({ ...(storedDec?.scope === engKey() ? storedDec.items : {}), ...state.decisions }).filter(([k, d]) => k.startsWith('C7|') && !I.blank(d?.observed)).map(([k, d]) => [k.slice(3), d.observed]));
    const run = await I.runControls(state.mapped.entities, S, { avail: state.mapped.avail, controls: scope(), allowExternalAI: external, images: state.images, observed, progress: (a, b, kind) => { bar.style.width = (100 * a / b) + '%'; note.textContent = kind === 'screenshot' ? `Reading screenshots ${a} / ${b}…` : `Reading written notes ${a} / ${b}…`; } });
    run.seconds = (performance.now() - t0) / 1000;
    run.id = 'run-' + Date.now();
    run.started = today();
    run.consistency = I.runConsistency(run.textRuns);
    // Parameter warnings (e.g. empty approver list), plus a reminder if the demo client name is
    // still entered while real files are loaded.
    run.warnings = I.settingsWarnings(S, run.controls);
    if (S.engagement.client === I.DEFAULT_SETTINGS.engagement.client && state.files.some(f => f.name !== 'ITGC_synthetic_evidence_FY2025.xlsx')) run.warnings.push(`The client name is still the demo value "${S.engagement.client}". Correct it in step 1 – it is printed on every workpaper.`);
    const cnt = r => run.items.filter(i => i.result === r).length;
    const settingsHash = await I.sha256(new TextEncoder().encode(JSON.stringify({ ...S, ai: { ...S.ai, api_key: '' } })));
    const resultsHash = await I.resultsFingerprint(run);
    run.log = { 'Run ID': run.id, Timestamp: run.started, Auditor: state.auditor || '(not entered)', 'Tool version': I.VERSION, 'Controls': run.controls.join(', '), 'Settings fingerprint': settingsHash.slice(0, 16), 'Results fingerprint': resultsHash.slice(0, 16), 'Period': S.period.start + ' to ' + S.period.end, 'Platform preset': `${S.platform?.identity || ''} / ${S.platform?.change || ''}`, 'Text assessment': S.ai.mode === 'llm' ? `LLM ${S.ai.provider} / ${S.ai.model} x${S.ai.runs}` : 'Keyword rules', 'Screenshots': state.images.length ? state.images.map(x => `${x.name} [sha256 ${x.sha256}]`).join('; ') + (visionUse ? ` – read by ${S.ai.provider} / ${S.ai.vision_model} x${S.ai.runs}` : ' – not read by AI') : 'None', 'Columns mapped with AI help': Object.entries(S.mapping).flatMap(([e, mp]) => Object.entries(mp.ai || {}).filter(([f, p]) => mp.fields?.[f] === p.column).map(([f, p]) => `${I.ENTITY_LABELS[e]}.${f} ← "${p.column}" (${p.model}, ${p.confidence})`)).join('; ') || 'None', 'Evidence sent outside this computer': external ? `Yes – to ${S.ai.url} (confirmed by the auditor)` : 'No', 'Input files': state.files.map(f => `${f.name} [sha256 ${f.sha256}]`).join('; '), 'Items tested': run.items.length, Exceptions: cnt('EXCEPTION'), 'Requires review': cnt('REVIEW'), 'Not tested': cnt('NOT TESTED'), 'Settings warnings': run.warnings.join(' | ') || 'None', 'Run time (s)': +run.seconds.toFixed(2), 'Active time in the tool before the run (min)': +effortMin([1, 2, 3, 4, 5]).toFixed(1) };
    const logs = store.get('runlog', []); logs.push(run.log); store.set('runlog', logs.slice(-200));
    // Decisions are carried over – from the previous run, or from this browser's storage after a
    // page reload – for items whose tool result did not change, within the same engagement only.
    // Decisions on controls that were not part of this run are kept as they are.
    const stored = store.get('decisions', null);
    const pool = { ...(stored?.scope === engKey() ? stored.items : {}), ...state.decisions }, keep = {};
    for (const it of run.items) { const k = it.control + '|' + it.record_id; if (pool[k]?.result === it.result) keep[k] = pool[k]; }
    for (const [k, d] of Object.entries(pool)) if (!run.controls.includes(k.split('|')[0])) keep[k] = d;
    state.run = run; state.decisions = keep; saveDecisions();
    go(5);
  }
  // ---------- Drill-down panels (results dashboard) ----------
  // Every number, attribute and item on the results screens can be clicked. It opens a panel
  // with the details behind it, so the auditor can see HOW each result was reached:
  //   showItems  – the list of items behind a number (click an item for its trace)
  //   showItem   – ONE item: each check with its rule and what was found, the data used, the
  //                original record as received from the client, and the auditor's decision
  //   showMethod – how a control was tested: population derivation, evidence used, data checks,
  //                the rule and procedure of each attribute, and the parameters applied
  const RES_TXT = { EXCEPTION: 'exceptions', REVIEW: 'to review', 'NOT TESTED': 'not tested', PASS: 'passed' };
  const RES_CLS = { EXCEPTION: 'exc', REVIEW: 'rev', 'NOT TESTED': 'nt', PASS: 'pass' };
  const RESULTS = ['EXCEPTION', 'REVIEW', 'NOT TESTED', 'PASS'];
  const panel = (title, ...content) => {
    const close = () => { if (dlg.open) dlg.close(); dlg.remove(); };
    const dlg = h('dialog', { class: 'drill', onclick: e => { if (e.target === dlg) close(); }, onclose: () => dlg.remove() },
      h('div', { class: 'dh' }, h('h3', {}, title), h('button', { class: 'btn secondary small', onclick: close }, 'Close')), h('div', { class: 'dbody' }, ...content));
    document.body.append(dlg); dlg.showModal(); return close;
  };
  // Closes all panels and opens the Review screen with the given filter.
  const toReview = f => { store.set('reviewFilter', f); document.querySelectorAll('dialog.drill').forEach(d => { if (d.open) d.close(); d.remove(); }); go(6); };
  // A two-column table "field → value"; empty values are shown as "(empty)" rather than hidden.
  const kvTable = obj => h('table', { class: 'kv' }, ...Object.entries(obj || {}).filter(([k]) => !k.startsWith('_')).map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v === null || v === undefined || v === '' ? h('span', { class: 'muted' }, '(empty)') : String(v)))));
  const ticks = i => i.attributes.map(a => h('span', { title: `${a.id}. ${a.name}: ${a.detail}` }, h('span', { class: 'small muted' }, a.id), tick(a.result)));

  // The list of items behind a number or an attribute. filter = the matching Review filter (optional).
  function showItems(title, list, intro, filter) {
    const rows = list.slice(0, 500).map(i => h('tr', { class: 'clickrow', title: 'Click to see how the result was reached', onclick: () => showItem(i) },
      h('td', {}, h('b', {}, i.record_id), h('div', { class: 'small muted' }, i.control)), h('td', {}, chip(i.result)), h('td', { class: 'ticks' }, ticks(i)),
      h('td', { class: 'small' }, i.description, i.reason ? h('div', { class: 'muted' }, i.reason.length > 240 ? i.reason.slice(0, 240) + '…' : i.reason) : null)));
    panel(title, intro ? h('p', { class: 'sub' }, intro) : null,
      h('p', { class: 'small muted' }, list.length ? `${list.length} item(s)${list.length > 500 ? ' – the first 500 are shown' : ''}. Click an item to see each check, the data used and the original record.` : 'No items.'),
      list.length ? h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ...['Item', 'Result', 'Attributes', 'Description / why'].map(x => h('th', {}, x)))), h('tbody', {}, rows))) : null,
      filter && list.some(i => i.result !== 'PASS') ? h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'btn small', onclick: () => toReview(filter) }, 'Decide on these in Review & export', ico('right'))) : null);
  }

  // ONE item, step by step: the rule of each attribute, what the tool found, the resulting
  // tickmark, why the item got its overall result, the data used and the original source record.
  function showItem(i) {
    const defs = CTRL[i.control].attributes, d = state.decisions[i.control + '|' + i.record_id];
    const worst = i.attributes.filter(a => a.result === i.result && a.result !== 'PASS');
    const verdict = i.result === 'PASS' ? 'Every attribute was met (or was not applicable), so the item PASSES.'
      : i.result === 'NOT TESTED' ? 'None of the attributes could be tested from the evidence, so the item is NOT TESTED – test it manually.'
        : `The item is ${i.result} because of attribute${worst.length > 1 ? 's' : ''} ${worst.map(a => a.id).join(', ')}. An item always takes its most serious attribute result: EXCEPTION, then REVIEW, then PASS.`;
    const steps = h('ol', { class: 'steps' }, ...i.attributes.map(a => {
      const def = defs.find(x => x.id === a.id);
      return h('li', { class: 'st-' + a.result.replace(/[^A-Z]/gi, '') }, h('div', { class: 'sh' }, tick(a.result), h('b', {}, a.id === '!' ? a.name : `${a.id}. ${a.name}`), h('span', { class: 'small muted', style: 'margin-left:auto' }, a.result)),
        def?.test ? h('div', { class: 'small' }, h('span', { class: 'lbl' }, 'Rule'), def.test) : null,
        h('div', { class: 'small' }, h('span', { class: 'lbl' }, 'Found'), a.detail));
    }));
    const src = i.source || {}, raw = src._raw || {};
    const shots = state.images.filter(img => JSON.stringify(i.data || {}).includes(img.name) || i.attributes.some(a => String(a.detail).includes(img.name)) || (d?.evidence || []).some(ev => ev.sha256 === img.sha256));
    panel(`${i.control} · ${i.record_id}`,
      h('div', { class: 'row', style: 'gap:10px;align-items:center' }, chip(i.result), h('span', {}, i.description)),
      msg(i.result === 'PASS' ? 'ok' : i.result === 'EXCEPTION' ? 'err' : 'warn', verdict),
      h('h4', {}, `How the result was reached (${CTRL[i.control].name})`), steps,
      h('h4', {}, 'Data the tool used', tip('The values after the tool has read them: dates converted, IDs matched, related records (tickets, approvals, incidents) found.')), kvTable(i.data),
      h('h4', {}, 'Original record as received', tip('Exactly what the client\'s file contains for this item, before any conversion – use it to trace the item back to the source (accuracy of the IPE).')),
      Object.keys(raw).length ? [h('p', { class: 'small muted' }, `${src._sheet ? `Sheet "${src._sheet}"` : 'Source file'}${src._row ? `, row ${src._row}` : ''}.`), kvTable(raw)]
        : h('p', { class: 'small muted' }, i.control === 'C7' ? 'This setting is not in the configuration export – the evidence is the screenshot(s) or the value you saw yourself.' : 'No source record.'),
      shots.length ? [h('h4', {}, 'Screenshots'), h('div', { class: 'row' }, ...shots.map(img => h('span', { class: 'shotline' }, h('img', { class: 'thumb', src: `data:${img.mime};base64,${img.b64}`, alt: img.name, title: 'Click to enlarge', onclick: () => showImage(img) }), img.name)))] : null,
      i.result !== 'PASS' ? [h('h4', {}, 'Your decision'), d?.decision ? h('p', {}, h('b', {}, d.decision), d.comment ? ` – ${d.comment}` : '', h('span', { class: 'small muted' }, d.by ? ` (${d.by}, ${d.at})` : '')) : h('p', { class: 'muted' }, 'Not decided yet.')] : null,
      h('div', { class: 'row', style: 'margin-top:14px' }, h('button', { class: 'btn secondary small', onclick: () => toReview({ control: i.control, result: 'all', q: i.record_id }) }, i.result === 'PASS' ? 'Show in Review & export' : 'Decide on this item', ico('right'))));
  }

  // HOW A CONTROL WAS TESTED: the same information as the workpaper leadsheet and population
  // sheet, but clickable – each attribute's result counts open the items behind them.
  function showMethod(c) {
    const r = state.run, D = CTRL[c], S = state.settings, its = r.items.filter(i => i.control === c);
    const dv = r.derivation?.[c] || { steps: [], population: its.length };
    // Population derivation as a funnel: start count, each "Less:" step and the remaining number.
    let left = null; const start = Math.max(1, ...dv.steps.filter(s => !/^Note/i.test(s.step)).map(s => s.n));
    const fun = h('table', { class: 'funnel' }, ...dv.steps.map(s => {
      if (/^Note/i.test(s.step)) return h('tr', { class: 'note' }, h('td', { colspan: 3, class: 'small muted' }, s.step));
      left = left === null ? s.n : left + s.n;
      return h('tr', {}, h('td', {}, s.step), h('td', { class: 'n' }, left === s.n && s.n >= 0 ? s.n : (s.n > 0 ? '+' : '') + s.n), h('td', { class: 'fb' }, h('i', { style: `width:${Math.max(0, left) / start * 70}%` }), h('span', { class: 'small muted' }, `${left} left`)));
    }), h('tr', { class: 'tot' }, h('td', {}, h('b', {}, 'Population tested (100%, no sampling)')), h('td', { class: 'n' }, h('b', {}, dv.population)), h('td', {})));
    // Evidence used: the file / sheet behind each evidence type and its number of records.
    const ev = Object.entries(D.evidence).map(([e, req]) => { const sh = S.mapping[e]?.sheet, n = state.mapped?.entities?.[e]?.length; return h('tr', {}, h('td', {}, I.ENTITY_LABELS[e], req.required ? '' : h('span', { class: 'small muted' }, ' (optional)')), h('td', {}, sh || h('span', { class: 'muted' }, 'not loaded')), h('td', { class: 'n' }, n ?? '–')); });
    const chk = (state.checks || []).filter(x => D.evidence[x.entity]), bad = chk.filter(x => x.Status !== 'OK' && x.Status !== 'INFO');
    // Attributes: rule, procedure, and clickable result counts.
    const attrRows = D.attributes.map(a => {
      const counts = RESULTS.concat('N/A').map(res => [res, its.filter(i => i.attributes.some(x => x.id === a.id && x.result === res))]).filter(([, l]) => l.length);
      return h('tr', {}, h('td', {}, h('b', {}, `${a.id}. ${a.name}`), h('div', { class: 'small' }, a.test)), h('td', { class: 'small' }, a.procedure),
        h('td', {}, h('div', { class: 'cnts' }, counts.map(([res, l]) => h('button', { class: 'cellbtn c-' + (RES_CLS[res] || 'na'), onclick: () => showItems(`${c} attribute ${a.id} – ${l.length} ${RES_TXT[res] || 'not applicable'}`, l, `${a.name}: ${a.test}`) }, `${l.length} ${res === 'N/A' ? 'N/A' : RES_TXT[res]}`)))));
    });
    // Parameters applied (from step 4), flattened to readable lines.
    const fmt = v => Array.isArray(v) ? (v.length ? v.join(', ') : '(empty – any)') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v);
    const params = []; const walk = (o, pre) => { for (const [k, v] of Object.entries(o || {})) { if (['enabled', 'name', 'requirements'].includes(k)) continue; const lbl = (pre ? pre + ' – ' : '') + k.replace(/_/g, ' '); if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, lbl); else params.push([lbl, fmt(v)]); } };
    walk(S.controls[c]); if (['C4', 'C5'].includes(c)) walk(S.deployments, 'deployments');
    if (c === 'C7') (S.controls.C7.requirements || []).forEach(q => params.push([`requirement – ${q.setting}`, I.reqText(q)]));
    const lim = r.limitations?.[c] || [];
    panel(`${c} – ${S.controls[c].name}: how it was tested`,
      h('p', { class: 'sub' }, D.description),
      h('table', { class: 'kv' }, h('tr', {}, h('th', {}, 'Objective'), h('td', {}, D.objective)), h('tr', {}, h('th', {}, 'Risk addressed'), h('td', {}, D.risk)), h('tr', {}, h('th', {}, 'IT process'), h('td', {}, D.process || '')), h('tr', {}, h('th', {}, 'Audit judgement required'), h('td', {}, D.judgement || '')), h('tr', {}, h('th', {}, 'Audit period'), h('td', {}, `${S.period.start} – ${S.period.end}`)), h('tr', {}, h('th', {}, 'Population definition'), h('td', {}, D.population))),
      h('h4', {}, '1. How the population was derived'), fun,
      h('h4', {}, '2. Evidence used'), h('table', { class: 'funnel' }, h('tr', {}, h('th', {}, 'Evidence'), h('th', {}, 'File / sheet'), h('th', { class: 'n' }, 'Records')), ...ev),
      h('p', { class: 'small' }, `Completeness and accuracy checks on this evidence: ${chk.length - bad.length} of ${chk.length} without findings.`, bad.length ? h('ul', {}, bad.map(x => h('li', {}, chip(x.Status), ` ${x.Evidence} – ${x.Check}: ${x.Detail}`))) : null),
      h('h4', {}, '3. What was checked for every item'), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Attribute and rule'), h('th', {}, 'What the tool did'), h('th', {}, 'Results (click for the items)'))), h('tbody', {}, attrRows))),
      lim.length ? msg('warn', h('b', {}, 'Not (fully) tested automatically: '), lim.map(x => `${x.id}. ${x.name} (missing ${x.missing.join(', ')})`).join('; '), ' – test manually.') : null,
      h('h4', {}, '4. How an item\'s result is decided'),
      h('p', { class: 'small' }, 'Each attribute gets a tickmark. The item takes the most serious one: any EXCEPTION → EXCEPTION; otherwise any REVIEW → REVIEW; otherwise PASS. N/A (e.g. no ticket, so its approval cannot be checked) does not count. When the tool is not sure – a missing date, an approval only in a comment, an unreadable value – it says REVIEW, never PASS.'),
      h('h4', {}, '5. Parameters applied (step 4)'), params.length ? h('table', { class: 'kv' }, ...params.map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v)))) : h('p', { class: 'muted' }, 'No parameters.'),
      h('div', { class: 'row', style: 'margin-top:14px' }, h('button', { class: 'btn secondary small', onclick: () => { document.querySelectorAll('dialog.drill').forEach(x => { x.close(); x.remove(); }); go(4); } }, 'Change the parameters'), its.some(i => i.result !== 'PASS') ? h('button', { class: 'btn small', onclick: () => toReview({ control: c, result: 'flagged', q: '' }) }, 'Review the flagged items', ico('right')) : null));
  }

  // Screen 5 – RUN TESTS: the run button, warnings for controls that could not run or attributes
  // that could not be tested, one result card per control (big numbers, a coloured bar and the
  // counts per attribute), and the technical run log.
  function viewRun(m) {
    pageHead(m, 5, 'The tool checks every item of the population against every attribute – no sampling. Each item gets PASS, EXCEPTION or REVIEW (or NOT TESTED if the evidence lacks every field it needs).');
    if (!state.files.length) { m.append(msg('warn', 'No files yet. ', h('a', { href: '#', onclick: e => { e.preventDefault(); go(2); } }, 'Go to step 2 to add them.'))); actionBar(m, 2, null); return; }
    m.append(helpBox(5, ['Click the run button. It takes a few seconds (longer with the AI option).', 'Read the overview and the card of each control: red = exceptions, amber = items you need to review, green = passed. Click any number or attribute to see the items behind it, then an item to see each check, the data used and the original record. "How this was tested" shows the population derivation, the rules and the parameters.', 'Continue to "Review & export" to decide on the flagged items and download the workpapers.']));
    const r = state.run;
    const items = r ? r.items.length : null;
    m.append(h('div', { class: 'card' }, h('div', { class: 'runbox' }, h('div', { class: 'big-ico' }, ico('play')),
      h('div', {}, h('h3', {}, r ? `Tested ${items} items on ${r.started.slice(0, 16)}` : 'Ready to test'), h('p', { class: 'sub', style: 'margin:0' }, r ? 'Run again after changing files or settings.' : `Controls: ${scope().join(', ')} · every item will be checked.`)),
      h('button', { class: 'btn big' + (r ? ' secondary' : ''), onclick: () => doRun(m) }, ico('play'), r ? 'Run again' : `Run tests (${scope().join(', ')})`))));
    if (!r) { actionBar(m, 3, [6, 'Review & export', false, 'Run the tests first']); return; }
    for (const s of r.skipped) m.append(msg('err', h('b', {}, `${s.control} could not run. `), s.reason.replace('Missing evidence:', 'Missing:') + '. Add the file in step 2 or check the columns in step 3.'));
    for (const w of r.warnings || []) m.append(msg('warn', h('b', {}, 'Check the settings. '), w));
    for (const [c, l] of Object.entries(r.limitations || {})) for (const x of l) m.append(msg('warn', h('b', {}, `${c} attribute ${x.id} (${x.name}) was ${x.partial ? 'only partly' : 'not'} tested. `), `The files do not contain ${x.missing.join(', ')}. ${x.partial ? 'Test that part manually – the workpaper leadsheet lists it as a limitation.' : 'Test it manually – these cells are yellow (N/T) in the workpaper.'}`));
    // OVERVIEW: totals over all controls and a control × result table. Every number opens the items behind it.
    const byRes = (list, x) => list.filter(i => i.result === x);
    const stack = (list) => { const tot = list.length || 1; return h('div', { class: 'bar' }, RESULTS.map(x => h('i', { class: 'b-' + RES_CLS[x], style: `width:${byRes(list, x).length / tot * 100}%`, title: `${byRes(list, x).length} ${RES_TXT[x]}` }))); };
    const openRes = (c, x) => { const base = c ? r.items.filter(i => i.control === c) : r.items, l = x ? byRes(base, x) : base; showItems(`${c ? c + ' – ' + state.settings.controls[c].name : 'All controls'}: ${l.length} ${x ? RES_TXT[x] : 'items tested'}`, l, x === 'EXCEPTION' ? 'At least one attribute was clearly not met. Confirm each one (or clear it with a documented reason) in Review & export.' : x === 'REVIEW' ? 'The tool could not decide from the evidence – your judgement is needed. The details say what to look at.' : x === 'NOT TESTED' ? 'The evidence lacks every field these items need – test them manually.' : x === 'PASS' ? 'Every attribute was met. Open any item to see the checks behind the PASS.' : null, { control: c || '', result: x || 'all', q: '' }); };
    const exCtl = r.controls.filter(c => r.items.some(i => i.control === c && i.result === 'EXCEPTION'));
    const kpi = (x, label) => { const k = x ? byRes(r.items, x).length : r.items.length; return h('button', { class: 'kpi ' + (x ? RES_CLS[x] : ''), onclick: () => openRes('', x), title: 'Click for the items' }, h('b', {}, k), h('span', {}, label)); };
    const cell = (c, x) => { const l = x ? byRes(r.items.filter(i => i.control === c), x) : r.items.filter(i => i.control === c); return h('td', { class: 'n' }, l.length ? h('button', { class: 'cellbtn c-' + (x ? RES_CLS[x] : 'all'), onclick: () => openRes(c, x) }, l.length) : h('span', { class: 'muted' }, '0')); };
    m.append(h('div', { class: 'card overview' }, h('h3', {}, ico('chart'), 'Overview', tip('Click any number to see the items behind it, then click an item to see each check, the data used and the original record. "How tested" explains the population, the rules and the parameters of a control.')),
      h('p', { class: 'sub' }, `${r.controls.length} control(s), audit period ${state.settings.period.start} – ${state.settings.period.end}, every item tested (no sampling). ${exCtl.length ? `Exceptions in ${exCtl.join(', ')}.` : 'No exceptions.'} Click any number for the details.`),
      h('div', { class: 'kpis' }, kpi('', 'items tested'), kpi('EXCEPTION', 'exceptions'), kpi('REVIEW', 'to review'), r.items.some(i => i.result === 'NOT TESTED') ? kpi('NOT TESTED', 'not tested') : null, kpi('PASS', 'passed')),
      h('div', { class: 'scroll' }, h('table', { class: 'matrix' }, h('thead', {}, h('tr', {}, h('th', {}, 'Control'), h('th', { class: 'n' }, 'Population'), h('th', { class: 'n' }, 'Exceptions'), h('th', { class: 'n' }, 'To review'), h('th', { class: 'n' }, 'Not tested'), h('th', { class: 'n' }, 'Passed'), h('th', {}, 'Share'), h('th', {}, ''))),
        h('tbody', {}, r.controls.map(c => h('tr', {}, h('td', {}, h('b', {}, c), ' ', state.settings.controls[c].name), cell(c, ''), ...RESULTS.map(x => cell(c, x)), h('td', { style: 'min-width:130px;vertical-align:middle' }, stack(r.items.filter(i => i.control === c))), h('td', {}, h('button', { class: 'linkbtn small', onclick: () => showMethod(c) }, 'How tested')))))))));
    const g = h('div', { class: 'grid' });
    for (const c of r.controls) {
      const its = r.items.filter(i => i.control === c), n = x => its.filter(i => i.result === x).length, tot = its.length || 1;
      const nFlag = n('EXCEPTION') + n('REVIEW') + n('NOT TESTED');
      // Each attribute line is a button: it opens the items where that attribute was not met
      // (or, if all met, every item, so the auditor can see the evidence behind the PASS).
      const attrs = CTRL[c].attributes.map(a => {
        const bad = its.filter(i => i.attributes.some(x => x.id === a.id && ['EXCEPTION', 'REVIEW', 'NOT TESTED'].includes(x.result)));
        const chips = ['EXCEPTION', 'REVIEW', 'NOT TESTED'].map(res => [res, its.filter(i => i.attributes.some(x => x.id === a.id && x.result === res)).length]).filter(([, k]) => k).map(([res, k]) => h('span', { class: 'chip ' + res.replace(/ /g, '') }, `${k} ${{ EXCEPTION: k > 1 ? 'exceptions' : 'exception', REVIEW: 'to review', 'NOT TESTED': 'not tested' }[res]}`));
        return h('button', { class: 'a', title: a.test, onclick: () => showItems(`${c} attribute ${a.id} – ${a.name}`, bad.length ? bad : its, `Rule: ${a.test} ${bad.length ? `These ${bad.length} item(s) did not clearly meet it.` : 'All items met it – the list shows every item.'}`) }, h('span', {}, `${a.id}. ${a.name}`), h('span', { class: 'chips' }, chips.length ? chips : h('span', { class: 'chip PASS' }, ico('check'), 'all met')));
      });
      const numBtn = (x, cls, label) => h('button', { class: 'num ' + cls, onclick: () => openRes(c, x), title: 'Click for the items' }, h('b', {}, n(x)), h('span', {}, label));
      const dv = r.derivation?.[c], first = dv?.steps?.find(s => !/^Note/i.test(s.step));
      g.append(h('div', { class: 'stat' }, h('div', { class: 't' }, `${c} – ${state.settings.controls[c].name}`), h('div', { class: 'small muted' }, `Population ${its.length} · coverage 100%`, first && first.n !== its.length ? ` · from ${first.n} records in the extract` : ''),
        h('div', { class: 'nums' }, numBtn('EXCEPTION', 'exc', 'exceptions'), numBtn('REVIEW', 'rev', 'to review'), n('NOT TESTED') ? numBtn('NOT TESTED', 'nt', 'not tested') : null, numBtn('PASS', 'pass', 'passed')),
        stack(its),
        // An empty population is not "no exceptions": the control could not be tested at all.
        its.length ? null : msg('warn', h('b', {}, 'Empty population. '), 'Confirm independently that there were no items in the period and that the extract and the period are right. With no occurrences, the control cannot be concluded as operating effectively.'),
        h('div', { class: 'attrs' }, attrs),
        h('div', { class: 'row', style: 'margin-top:12px;gap:8px' }, h('button', { class: 'btn ghost small', onclick: () => showMethod(c) }, ico('info'), 'How this was tested'),
          nFlag ? h('button', { class: 'btn secondary small', onclick: () => { store.set('reviewFilter', { control: c, result: 'flagged', q: '' }); go(6); } }, `Review ${nFlag} flagged items`, ico('right')) : null)));
    }
    m.append(g);
    const info = h('details', { class: 'card', style: 'margin-top:18px' }, h('summary', {}, 'Technical run log (recorded in the workpaper)'), h('div', { class: 'tablewrap', style: 'margin-top:12px' }, h('table', {}, ...Object.entries(r.log).map(([k, v]) => h('tr', {}, h('th', { style: 'width:200px;position:static' }, k), h('td', { class: 'small' }, String(v)))))));
    if (r.consistency) info.append(h('p', {}, `AI consistency over ${r.consistency.runs} runs on ${r.consistency.items} texts: all runs agree on ${pct(r.consistency.all_runs_agree)} of texts; mean pairwise agreement ${pct(r.consistency.mean_pairwise_agreement)}; mean Cohen’s kappa ${num(r.consistency.mean_pairwise_kappa)}. Items where runs disagree are set to REVIEW.`));
    m.append(info);
    actionBar(m, 3, [6, 'Review & export']);
  }

  // ---------- Step 6: review and export ----------
  const DECISIONS = ['', ...WORKPAPER.DECISIONS];
  // Builds the Excel workpaper of one control (workpaper.js) and downloads it.
  function exportWorkpaper(c) {
    const sheets = WORKPAPER.build(c, { run: state.run, settings: state.settings, decisions: state.decisions, checks: state.checks || [], mapped: state.mapped || {}, files: state.files, images: state.images, auditor: state.auditor, entities: state.mapped?.entities || {}, ITGC: I, XLSX_LITE });
    download(WORKPAPER.fileName(c, state.settings, state.run), XLSX_LITE.writeBook(sheets), XTYPE);
  }
  // Screen 6 – REVIEW & EXPORT: review progress, workpaper downloads, then the list of items with
  // filters. For every EXCEPTION or REVIEW item the auditor chooses a decision and writes a comment;
  // these are saved immediately and appear in the workpaper.
  function viewReview(m) {
    pageHead(m, 6, 'Decide on every item the tool flagged, then download the workpapers for the audit file.');
    const r = state.run; if (!r) { m.append(msg('warn', 'Run the tests first. ', h('a', { href: '#', onclick: e => { e.preventDefault(); go(5); } }, 'Go to step 5.'))); actionBar(m, 5, null); return; }
    m.append(helpBox(6, ['For each flagged item, open the details to see why it was flagged.', 'Choose your decision: "Confirmed exception", "Not an exception" or "More information needed", and add a short comment. "Not an exception" always needs the reason in the comment.', 'Download the workpaper of each control. Your decisions (with your name and the time) are included – you can also finish them later in Excel.']));
    // Flagged items are counted afresh each time: a C7 value seen by the auditor can change a result.
    const flaggedNow = () => r.items.filter(i => i.result !== 'PASS');
    const flagged = flaggedNow();
    // Before anything is sent to a language model that is not on this computer: explicit consent (once per session).
    const aiConsent = () => { const ai = state.settings.ai; if (I.isLocalUrl(ai.url) || state.aiConsent) return true; if (confirm(`The language model address ${ai.url} is NOT on this computer. The item's data, your comment and any attached screenshot would be sent there. Continue only with synthetic data, or with the client's and your firm's approval.`)) { state.aiConsent = true; return true; } return false; };
    // An item counts as concluded when it is a confirmed exception, or "Not an exception" WITH a
    // reason. Clearing a tool flag without documented rationale is a classic review point.
    const noReason = d => d?.decision === 'Not an exception' && !String(d.comment || '').trim();
    const concluded = () => flaggedNow().filter(i => { const d = state.decisions[i.control + '|' + i.record_id]; return ['Confirmed exception', 'Not an exception'].includes(d?.decision) && !noReason(d); }).length;
    const progBar = h('div'), progTxt = h('b', {});
    const updateProg = () => { const fl = flaggedNow(), d = concluded(), nr = fl.filter(i => noReason(state.decisions[i.control + '|' + i.record_id])).length; progBar.style.width = (fl.length ? d / fl.length * 100 : 100) + '%'; progTxt.textContent = fl.length ? `${d} of ${fl.length} flagged items concluded${nr ? ` · ${nr} cleared without a reason` : ''}` : 'Nothing was flagged – no decisions needed'; };
    updateProg();
    m.append(h('div', { class: 'card' }, h('h3', {}, ico('clipboard'), 'Your review'), h('div', { class: 'reviewprog', style: 'margin:10px 0 16px' }, progTxt, h('div', { class: 'progress' }, progBar)),
      h('h3', { style: 'margin-top:4px' }, ico('download'), 'Workpapers', tip('One Excel file per control: Leadsheet (summary and conclusion), C&A, Population, Testing table with tickmarks, Exceptions, source data and run log. Yellow cells are for you to complete.')),
      h('p', { class: 'sub' }, 'One Excel file per control, ready for the audit file.'),
      h('div', { class: 'exports' },
        ...r.controls.map(c => h('button', { class: 'btn', onclick: () => exportWorkpaper(c) }, ico('download'), `Export ${c} workpaper`)),
        r.controls.length > 1 ? h('button', { class: 'btn secondary', onclick: async () => { for (const c of r.controls) { exportWorkpaper(c); await new Promise(res => setTimeout(res, 600)); } } }, 'Export all') : null,
        h('button', { class: 'btn ghost', onclick: exportRaw }, 'Raw results (one file)')),
      state.settings.ai.assist ? (() => { const todo = r.items.filter(i => i.result === 'REVIEW' && !state.decisions[i.control + '|' + i.record_id]?.ai); return h('div', { style: 'margin-top:14px' }, h('h3', {}, ico('help'), 'AI judgement proposals', tip('A local language model proposes "Confirmed exception", "Not an exception" or "More information needed" for each item, with its reasoning. You decide; the proposal is recorded next to your decision.')),
        h('button', { class: 'btn secondary', disabled: !todo.length || null, onclick: async e => { if (!aiConsent()) return; const b = e.currentTarget; b.disabled = true; let n = 0; for (const i of todo) { b.textContent = `Asking the model… ${++n} / ${todo.length}`; const k = i.control + '|' + i.record_id, d = state.decisions[k] || { decision: '', comment: '' }; d.ai = await I.judgeItem(i, state.settings.ai, { comment: d.comment }); d.result = i.result; state.decisions[k] = d; } saveDecisions(); go(6); toast(`AI proposals received for ${todo.length} item(s)`); } }, todo.length ? `Get proposals for ${todo.length} REVIEW item(s)` : 'All REVIEW items have a proposal')); })() : null));
    // PASS RE-PERFORMANCE card (thesis 4.8 / interview Q25)
    if (reperf.scope !== engKey()) { reperf.items = {}; reperf.scope = engKey(); }
    const rpBody = h('div'), rpSum = h('span', { class: 'small muted' });
    const drawRp = () => {
      const sample = reperf.sampled ? passSample(r, reperf.n) : [];
      const done = sample.filter(i => reperf.items[i.control + '|' + i.record_id]?.verdict), dis = done.filter(i => reperf.items[i.control + '|' + i.record_id].verdict === 'Disagree');
      rpSum.textContent = sample.length ? `${done.length} of ${sample.length} re-performed${dis.length ? ` · ${dis.length} where you disagree with PASS` : ''}` : '';
      rpBody.replaceChildren(!sample.length ? '' : h('div', { class: 'scroll', style: 'margin-top:10px' }, h('table', {}, h('thead', {}, h('tr', {}, ...['Item', 'Description', 'Your re-performance', 'Comment'].map(x => h('th', {}, x)))),
        h('tbody', {}, sample.map(i => { const k = i.control + '|' + i.record_id, d = reperf.items[k] || {};
          return h('tr', {}, h('td', {}, h('button', { class: 'linkbtn', onclick: () => showItem(i) }, h('b', {}, i.record_id)), h('div', { class: 'small muted' }, i.control)), h('td', { class: 'small' }, i.description),
            h('td', {}, h('select', { onchange: e => { reperf.items[k] = { ...d, verdict: e.target.value, by: state.auditor || '(name not entered)', at: today().slice(0, 16) }; saveReperf(); drawRp(); } }, ...[['', '– choose –'], ['Agree', 'Agree – PASS confirmed'], ['Disagree', 'Disagree – should not pass']].map(([v, t]) => h('option', { value: v, selected: d.verdict === v || null }, t)))),
            h('td', {}, h('input', { type: 'text', value: d.comment || '', placeholder: 'What you inspected…', onchange: e => { reperf.items[k] = { ...reperf.items[k], comment: e.target.value }; saveReperf(); } })));
        })))));
    };
    m.append(h('div', { class: 'card' }, h('h3', {}, ico('check'), 'Re-perform a sample of PASS items', tip('Validation of the tool: a reproducible sample of items the tool passed is inspected again by you. If you agree with every PASS, this supports relying on PASS results without re-performing all of them; any disagreement is a finding about the tool.')),
      h('div', { class: 'row', style: 'align-items:flex-end' }, field('Items per control', h('input', { type: 'number', min: 1, max: 50, value: reperf.n, style: 'max-width:90px', onchange: e => { reperf.n = Math.max(1, +e.target.value || 5); saveReperf(); drawRp(); } }), 'max-width:140px'),
        h('button', { class: 'btn secondary', onclick: () => { reperf.sampled = true; saveReperf(); drawRp(); } }, reperf.sampled ? 'Sample selected' : 'Select sample'), rpSum), rpBody));
    drawRp();
    const f = store.get('reviewFilter', { control: '', result: 'flagged', q: '' });
    if (f.control && !r.controls.includes(f.control)) f.control = '';
    const body = h('tbody');
    const count = h('span', { class: 'small muted', style: 'align-self:flex-end;padding-bottom:9px' });
    // Redraws the item list whenever a filter (control, result, search text) changes.
    const draw = () => {
      store.set('reviewFilter', f); body.replaceChildren();
      const rows = r.items.filter(i => (!f.control || i.control === f.control) && (f.result === 'all' || (f.result === 'flagged' ? i.result !== 'PASS' : f.result === 'NOT TESTED' ? i.attributes.some(a => a.result === 'NOT TESTED') : i.result === f.result)) && (!f.q || (i.record_id + ' ' + i.description + ' ' + i.reason).toLowerCase().includes(f.q.toLowerCase())));
      count.textContent = `${rows.length} item(s)`;
      for (const i of rows.slice(0, 1000)) body.append(itemRow(i));
      if (!rows.length) body.append(h('tr', {}, h('td', { colspan: 6, class: 'muted', style: 'text-align:center;padding:24px' }, 'No items match the filters.')));
      if (rows.length > 1000) body.append(h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'First 1000 shown; use the filters or the export for the rest.')));
    };
    // ONE ROW of the review table: the item, its attributes and why it was flagged, written
    // guidance, and the auditor's tools – decision, comment, "Value seen" (C7), attached
    // screenshots and the optional AI proposal. The row re-draws itself after a change.
    const itemRow = i => {
        const k = i.control + '|' + i.record_id, d = state.decisions[k] || { decision: '', comment: '' };
        // A hint under the decision when "Not an exception" has no reason yet.
        const hint = h('div', { class: 'small', style: 'color:var(--exc);margin-top:4px' });
        const updHint = () => { hint.textContent = noReason(d) ? 'Add the reason in the comment – clearing a flagged item needs documented rationale.' : ''; };
        // Every change records who decided and when (audit trail in the workpaper), and the tool
        // result it refers to (the decision is only carried over if that result stays the same).
        let tr;
        const save = redraw => { if (d.decision) { d.by = state.auditor || '(name not entered)'; d.at = today().slice(0, 16); } d.result = i.result; state.decisions[k] = d; saveDecisions(); renderNav(); updateProg(); updHint(); if (redraw) { const nt = itemRow(i); tr.replaceWith(nt); tr = nt; } };
        updHint();
        const flaggedItem = i.result !== 'PASS';
        // Guidance: what resolves each flagged attribute (from the control catalogue).
        const guide = CTRL[i.control].attributes.filter(x => x.guide && i.attributes.some(a => a.id === x.id && !['PASS', 'N/A'].includes(a.result))).map(x => `${x.id}. ${x.guide}`);
        // C7: the value the auditor saw in the evidence – judged by the same rule as in the run.
        const seen = i.control === 'C7' ? h('div', { class: 'seen' }, h('label', { class: 'small' }, 'Value seen in the evidence'), h('input', { type: 'text', value: d.observed ?? '', placeholder: 'e.g. 8 or Enabled', onchange: e => { const v = e.target.value.trim(); if (v) d.observed = v; else delete d.observed; I.applyObserved(i, state.settings, v); save(true); } }), h('div', { class: 'small muted' }, 'Read it yourself and check that the screenshot shows the system and the date.')) : null;
        // Screenshots attached to this item (kept in this tab; name + fingerprint go to the workpaper).
        const fileIn = h('input', { type: 'file', accept: '.png,.jpg,.jpeg,.webp', style: 'display:none', onchange: async e => { const fl = e.target.files[0]; if (!fl) return; const img = await readImage(fl, await fl.arrayBuffer()); state.images = [...state.images.filter(x => x.name !== img.name), img]; d.evidence = [...(d.evidence || []).filter(x => x.name !== img.name), { name: img.name, sha256: img.sha256 }]; save(true); toast('Screenshot attached'); } });
        const attachedList = (d.evidence || []).length ? h('div', { class: 'small' }, 'Attached: ', ...d.evidence.map(ev => { const img = state.images.find(x => x.sha256 === ev.sha256); return img ? h('a', { href: '#', style: 'margin-right:8px', onclick: e => { e.preventDefault(); showImage(img); } }, ev.name) : h('span', { class: 'muted', style: 'margin-right:8px', title: 'Load the file again to view it' }, ev.name); })) : null;
        // The AI proposal (optional): shown next to the decision; "Accept" copies it into the decision and says so in the comment.
        const ask = async btn => { if (!aiConsent()) return; btn.disabled = true; btn.textContent = 'Asking the model…'; const img = (d.evidence || []).map(ev => state.images.find(x => x.sha256 === ev.sha256)).filter(Boolean).pop(); d.ai = await I.judgeItem(i, state.settings.ai, { comment: d.comment, image: img }); delete d.aiAccepted; save(true); };
        const aiBox = d.ai ? h('div', { class: 'aiprop small' }, h('b', {}, 'AI proposal: ', d.ai.proposal), ' – ', d.ai.rationale, d.ai.missing ? h('div', {}, h('b', {}, 'Obtain: '), d.ai.missing) : null, h('div', { class: 'muted' }, `${d.ai.model}${d.ai.image ? ' · with screenshot ' + d.ai.image.split(' [')[0] : ''} · ${d.ai.at}${d.aiAccepted ? ' · accepted by you' : ''}`),
          d.ai.ok && !d.aiAccepted ? h('button', { class: 'btn ghost small', onclick: () => { d.decision = d.ai.proposal; if (!String(d.comment || '').trim()) d.comment = `Agreed with the AI proposal after reviewing the evidence: ${d.ai.rationale}`; d.aiAccepted = true; save(true); } }, 'Accept proposal') : null) : null;
        const tools = flaggedItem || i.control === 'C7' ? h('div', { class: 'itemtools' }, h('button', { class: 'btn ghost small', onclick: () => fileIn.click() }, ico('upload'), 'Attach screenshot'), fileIn, flaggedItem && state.settings.ai.assist ? h('button', { class: 'btn ghost small', onclick: e => ask(e.currentTarget) }, ico('help'), d.ai ? 'Ask AI again' : 'AI proposal') : null) : null;
        tr = h('tr', { class: 'r-' + i.result.replace(/ /g, '') }, h('td', {}, h('button', { class: 'linkbtn', title: 'How was this result reached?', onclick: () => showItem(i) }, h('b', {}, i.record_id)), h('div', { class: 'small muted' }, i.control), h('button', { class: 'linkbtn small', onclick: () => showItem(i) }, 'How?')), h('td', {}, chip(i.result)),
          h('td', { class: 'ticks' }, i.attributes.map(a => h('span', { title: `${a.id}. ${a.name}: ${a.detail}` }, h('span', { class: 'small muted' }, a.id), tick(a.result)))),
          h('td', {}, h('div', {}, i.description), h('details', { open: null }, h('summary', { class: 'small' }, i.result === 'PASS' ? 'What was checked' : 'Why it was flagged'), ...i.attributes.map(a => h('div', { class: 'attr' }, tick(a.result), h('span', {}, h('b', {}, `${a.id}. ${a.name}`), ': ', a.detail))),
            guide.length ? h('div', { class: 'guide small' }, h('b', {}, 'How to resolve: '), guide.map(g => h('div', {}, g))) : null), seen, attachedList, aiBox, tools),
          h('td', {}, !flaggedItem ? h('span', { class: 'small muted' }, 'no decision needed') : [h('select', { onchange: e => { d.decision = e.target.value; delete d.aiAccepted; save(); } }, ...DECISIONS.map(x => h('option', { value: x, selected: d.decision === x || null }, x || '– choose –'))), hint]),
          h('td', {}, !flaggedItem ? '' : h('textarea', { placeholder: 'Your comment…', onchange: e => { d.comment = e.target.value; save(); } }, d.comment)));
        return tr;
    };
    m.append(h('div', { class: 'card' }, h('h3', {}, ico('table'), 'Items'), h('div', { class: 'row', style: 'margin:8px 0 12px;align-items:flex-end' },
      field('Control', h('select', { onchange: e => { f.control = e.target.value; draw(); } }, h('option', { value: '' }, 'All controls'), ...r.controls.map(c => h('option', { value: c, selected: f.control === c || null }, `${c} – ${state.settings.controls[c].name}`))), 'max-width:330px'),
      field('Show', h('select', { onchange: e => { f.result = e.target.value; draw(); } }, ...[['flagged', 'Items to decide (exceptions, review, not tested)'], ['EXCEPTION', 'Exceptions only'], ['REVIEW', 'Review only'], ['NOT TESTED', 'With attributes not tested'], ['PASS', 'Passed items'], ['all', 'All items']].map(([v, t]) => h('option', { value: v, selected: f.result === v || null }, t))), 'max-width:290px'),
      field('Search', h('input', { type: 'text', value: f.q, placeholder: 'User, transport, job…', oninput: e => { f.q = e.target.value; draw(); } })), count),
      h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ...['Item', 'Result', 'Attributes', 'Details', 'Your decision', 'Comment'].map(x => h('th', {}, x)))), body))));
    draw();
    actionBar(m, 5, [7, 'Evaluate (optional)']);
  }
  // The simple all-controls export from version 1 (flat tables, no workpaper layout).
  function exportRaw() {
    const r = state.run, dec = state.decisions;
    const flaggedRows = r.items.filter(i => i.result !== 'PASS').map(i => ({ Control: i.control, 'Record ID': i.record_id, 'Tool result': i.result, Description: i.description, Reason: i.reason, 'Auditor decision': dec[i.control + '|' + i.record_id]?.decision || '', 'Auditor comment': dec[i.control + '|' + i.record_id]?.comment || '', 'Decided by / on': dec[i.control + '|' + i.record_id]?.decision ? `${dec[i.control + '|' + i.record_id].by || ''} ${dec[i.control + '|' + i.record_id].at || ''}`.trim() : '' }));
    const all = r.items.map(i => ({ Control: i.control, 'Record ID': i.record_id, 'Tool result': i.result, Description: i.description }));
    const attrs = r.items.flatMap(i => i.attributes.map(a => ({ Control: i.control, 'Record ID': i.record_id, Attribute: `${a.id}. ${a.name}`, Result: a.result, Detail: a.detail })));
    download(`ITGC_raw_results_${r.started.slice(0, 10)}.xlsx`, XLSX_LITE.writeXlsx([{ name: 'Flagged', rows: flaggedRows }, { name: 'All_items', rows: all }, { name: 'Attribute_results', rows: attrs }, { name: 'Data_checks', rows: (state.checks || []).map(({ entity, ...c }) => c) }, { name: 'Run_log', rows: [r.log] }, ...(r.consistency ? [{ name: 'AI_consistency', rows: [r.consistency, ...r.textRuns.map(t => ({ control: t.control, record_id: t.record_id, text: t.text, labels: t.labels.join(' / ') }))] }] : [])]), XTYPE);
  }

  // ---------- Step 7: evaluation ----------
  // Screen 7 – EVALUATE (thesis experiment): load the answer key to score the tool, load the
  // manual testers' results to score them and their agreement, download the template for manual
  // testers, and export everything. Also shows the run history of this browser.
  function viewEval(m) {
    pageHead(m, 7, 'Only for the thesis experiment: measure how well the tool (and manual testers) found the deviations planted in the test data.');
    const r = state.run; if (!r) { m.append(msg('warn', 'Run the tests first. ', h('a', { href: '#', onclick: e => { e.preventDefault(); go(5); } }, 'Go to step 5.'))); actionBar(m, 6, null); return; }
    m.append(helpBox(7, ['Load the answer key – the list of deviations that were planted in the test data.', 'Optionally load the manual testers\' results (use the template) to compare them with the tool.', 'Export the evaluation to Excel for the thesis.']));
    const readOne = async (file) => Object.values(await XLSX_LITE.readFile(file.name, await file.arrayBuffer()))[0];
    const strict = h('input', { type: 'checkbox', checked: !!state.evalStrict, style: 'width:auto', onchange: e => { state.evalStrict = e.target.checked; if (state.key) state.evalAuto = I.evaluateAutomated(r, state.key, state.evalStrict); if (state.key && state.manual) state.evalManual = I.evaluateManual(state.manual, state.key, r.populations, state.evalStrict); go(7); } });
    const kin = h('input', { type: 'file', accept: '.xlsx,.csv', style: 'display:none', onchange: async e => { state.key = await readOne(e.target.files[0]); state.evalAuto = I.evaluateAutomated(r, state.key, state.evalStrict); if (state.manual) state.evalManual = I.evaluateManual(state.manual, state.key, r.populations, state.evalStrict); go(7); toast('Answer key loaded'); } });
    const min = h('input', { type: 'file', accept: '.xlsx,.csv', style: 'display:none', onchange: async e => { state.manual = await readOne(e.target.files[0]); if (state.key) state.evalManual = I.evaluateManual(state.manual, state.key, r.populations, state.evalStrict); go(7); toast('Manual results loaded'); } });
    const tbl = (rows, fmt = {}) => { if (!rows?.length) return h('p', { class: 'muted' }, 'No rows.'); const cols = Object.keys(rows[0]); return h('div', { class: 'scroll' }, h('table', {}, h('tr', {}, ...cols.map(c => h('th', {}, c))), ...rows.map(x => h('tr', {}, ...cols.map(c => h('td', {}, fmt[c] ? fmt[c](x[c]) : num(x[c]))))))); };
    const P = { Precision: pct, Recall: pct, F1: pct, Coverage: pct, 'Sample precision': pct, 'Sample recall': pct, 'Population recall': pct, 'Percent agreement': pct, 'Review share': pct };
    m.append(h('div', { class: 'card' }, h('h3', {}, '1. Answer key', tip('Precision = share of flagged items that are real deviations. Recall = share of real deviations that were found. F1 balances both.')), h('p', { class: 'sub' }, 'A file with one row per real deviation and the columns control and record_id.'), h('div', { class: 'row' }, h('button', { class: 'btn secondary', onclick: () => kin.click() }, ico('upload'), state.key ? 'Load a different answer key' : 'Load answer key'), kin, h('label', { style: 'display:flex;gap:6px;align-items:center;margin:0;font-weight:400' }, strict, 'Strict count: only EXCEPTION (tool) and "Not pass" (manual) count as flagged; lenient: REVIEW and "Investigation required" count too')),
      state.evalAuto ? h('div', { style: 'margin-top:14px' }, h('h3', {}, 'Automated test vs answer key'), tbl(state.evalAuto, P)) : ''));
    const tmpl = () => { const rows = []; for (const c of r.controls.slice(0, 2)) for (let k = 0; k < 2; k++) rows.push({ Participant: 'P1', Control: c, 'Record ID': '', Conclusion: 'Pass / Not pass / Investigation required', Comment: '', Minutes: '' }); download('manual_results_template.xlsx', XLSX_LITE.writeXlsx([{ name: 'Manual_results', rows }, { name: 'Instructions', rows: [{ Instruction: 'One row per tested item. Participant = code (P1, P2...). Control = C1..C7. Record ID = user ID, transport / pull request, job count or setting exactly as in the evidence. Conclusion = Pass, Not pass or Investigation required. Comment = short reason. Minutes = total time spent on that control (repeat on each row or fill once).' }] }]), XTYPE); };
    m.append(h('div', { class: 'card' }, h('h3', {}, '2. Manual testing results', tip('Cohen\'s kappa measures how much two testers agree beyond chance: 1 = perfect, 0 = no better than chance.')), h('p', { class: 'sub' }, 'Collect the participants\' results in the template (one row per tested item), then load it here. Requires the answer key.'), h('div', { class: 'row' }, h('button', { class: 'btn secondary', onclick: tmpl }, ico('download'), 'Download template'), h('button', { class: 'btn secondary', disabled: !state.key || null, onclick: () => min.click() }, ico('upload'), 'Load manual results'), min),
      state.evalManual ? h('div', { style: 'margin-top:14px' }, h('h3', {}, 'Manual testing vs answer key'), tbl(state.evalManual.perf, P), h('h3', { style: 'margin-top:14px' }, 'Agreement between participants (items tested by both)'), tbl(state.evalManual.agreement, P)) : ''));
    // AI judgement proposals compared with the auditor's final decisions (agreement and Cohen's kappa).
    const jag = I.judgementAgreement(state.decisions);
    m.append(h('div', { class: 'card' }, h('h3', {}, 'AI proposals vs your decisions', tip('For flagged items where the local model made a proposal and you decided: how often you agreed, Cohen\'s kappa, and how often you accepted the proposal as it was (a very high share can be a sign of over-reliance).')),
      jag ? [tbl([jag.summary], P), h('details', { style: 'margin-top:8px' }, h('summary', {}, `Show the ${jag.rows.length} item(s)`), tbl(jag.rows))] : h('p', { class: 'muted' }, 'No items with both an AI proposal and your decision yet (switch on "AI judgement proposals" in Settings).')));
    // Effort log (thesis 2.3.3 / 4.5)
    const effortRows = [['Preparation – scope, load evidence, map & check data, settings (steps 1–4)', effortMin([1, 2, 3, 4])], ['Run tests and read the results (step 5)', effortMin([5])], ['Review flagged items, decisions, workpapers (step 6)', effortMin([6])], ['Evaluation for the thesis (step 7, not part of testing)', effortMin([7])]].map(([Phase, mins]) => ({ Phase, 'Active minutes': +mins.toFixed(1), Seconds: null }));
    effortRows.push({ Phase: 'Tool run time of the last run (seconds)', 'Active minutes': null, 'Seconds': +(r.seconds || 0).toFixed(2) });
    m.append(h('div', { class: 'card' }, h('h3', {}, 'Effort log', tip('Active time in each step of this engagement: only while this tab is visible and used (idle for more than 2 minutes is not counted). Time outside the tool – e.g. requesting evidence from the client – is not included; add it yourself.')),
      tbl(effortRows), h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn ghost small', onclick: () => { if (confirm('Reset the effort timer of this engagement to zero?')) { effort.ms = {}; store.set('effort', effort); go(7); } } }, 'Reset timer'))));
    // PASS re-performance results (thesis 4.8)
    const rpRows = r.controls.map(c => { const s = reperf.sampled ? passSample(r, reperf.n).filter(i => i.control === c) : [], v = s.map(i => reperf.items[c + '|' + i.record_id]?.verdict).filter(Boolean);
      return { Control: c, 'PASS items': r.items.filter(i => i.control === c && i.result === 'PASS').length, 'Sampled for re-performance': s.length, 'Re-performed': v.length, Agree: v.filter(x => x === 'Agree').length, Disagree: v.filter(x => x === 'Disagree').length }; });
    m.append(h('div', { class: 'card' }, h('h3', {}, 'Re-performance of PASS items', tip('From "Re-perform a sample of PASS items" on the Review screen. Disagreements mean the tool passed an item that should not pass.')),
      reperf.sampled ? tbl(rpRows) : h('p', { class: 'muted' }, 'No sample selected yet (Review & export → "Re-perform a sample of PASS items").')));
    if (state.evalAuto) m.append(h('div', { class: 'card' }, h('h3', {}, '3. Export'), h('button', { class: 'btn', onclick: () => download('ITGC_evaluation.xlsx', XLSX_LITE.writeXlsx([{ name: 'Automated', rows: state.evalAuto }, ...(state.evalManual ? [{ name: 'Manual', rows: state.evalManual.perf }, { name: 'Agreement', rows: state.evalManual.agreement }] : []), ...(r.consistency ? [{ name: 'AI_consistency', rows: [r.consistency] }] : []), ...(jag ? [{ name: 'AI_vs_auditor', rows: [jag.summary] }, { name: 'AI_vs_auditor_items', rows: jag.rows }] : []), { name: 'Effort', rows: effortRows }, ...(reperf.sampled ? [{ name: 'PASS_reperformance', rows: rpRows }, { name: 'PASS_reperformance_items', rows: passSample(r, reperf.n).map(i => ({ Control: i.control, 'Record ID': i.record_id, Verdict: reperf.items[i.control + '|' + i.record_id]?.verdict || '', Comment: reperf.items[i.control + '|' + i.record_id]?.comment || '', 'By / on': reperf.items[i.control + '|' + i.record_id]?.verdict ? `${reperf.items[i.control + '|' + i.record_id].by} ${reperf.items[i.control + '|' + i.record_id].at}` : '' })) }] : []), { name: 'Run_log', rows: [r.log] }]), XTYPE) }, ico('download'), 'Export evaluation (.xlsx)')));
    m.append(h('details', { class: 'card' }, h('summary', {}, 'Run history in this browser'), h('div', { style: 'margin-top:12px' }, tbl(store.get('runlog', []).slice().reverse())), h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn secondary small', onclick: () => download('ITGC_run_log.xlsx', XLSX_LITE.writeXlsx([{ name: 'Run_log', rows: store.get('runlog', []) }]), XTYPE) }, 'Export run history'))));
    actionBar(m, 6, null);
  }

  // When the page has loaded: build the header, show the version number and open step 1.
  document.addEventListener('DOMContentLoaded', () => { setupHeader(); $('#ver').textContent = 'v' + I.VERSION; go(1); });
})();
