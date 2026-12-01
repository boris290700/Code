// Automated check on the MULTI-SYSTEM dataset in sample_data/multisystem_FY2025 (made by
// tools/make_multisystem_dataset.js): Entra ID, Workday, ServiceNow, Jira, Bitbucket, Azure Data
// Factory, an AD password policy export and a Bitbucket screenshot.
// It checks that the exports are recognised and mapped automatically, that every seeded deviation
// is flagged, that the only other flags are the planted ambiguous records (all REVIEW), and the
// new parts: platform presets, e-mail matching, account status, pull-request filters, C5 with
// peer review, C7 configuration with screenshots (vision model simulated), "Value seen" by the
// auditor, and AI judgement proposals with their safeguards.
// Run with:  node tests/test_multisystem.js
const fs = require('fs'), path = require('path');
const X = require('../src/xlsx.js'), I = require('../src/engine.js'), W = require('../src/workpaper.js');
const dir = path.join(__dirname, '..', 'sample_data', 'multisystem_FY2025');
let failures = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures++; };

(async () => {
  // --- new value formats ---
  ok(I.accountActive('True') === true && I.accountActive('FALSE') === false && I.accountActive('Suspended') === false && I.accountActive('514') === false && I.accountActive('512') === true && I.accountActive('maybe') === null, 'account status: True / False / Suspended / AD userAccountControl (514 = disabled); unknown → null');
  ok(I.fmtD(I.parseDate('133812345678901234')) === '2025-01-13' && I.parseDate('Never logged in') === null && I.parseDate('9223372036854775807') === null && I.fmtD(I.parseDate('14/Mar/25 10:22 AM')) === '2025-03-14', 'dates: AD FILETIME, "never", Jira 14/Mar/25');
  ok(I.toNum('90.00:00:00') === 90 && I.toNum('12 characters') === 12 && I.toBool('Enabled') === true && I.toBool('Off') === false, 'configuration values: time span in days, numbers in text, switches');
  const jr = (op, expected, v) => I.judgeRequirement({ setting: 'x', op, expected }, v).result;
  ok(jr('>=', '8', '12') === 'PASS' && jr('between', '1..10', '0') === 'EXCEPTION' && jr('no', '', 'Enabled') === 'EXCEPTION' && jr('yes', '', 'perhaps') === 'REVIEW' && jr('>=', '8', '') === 'REVIEW', 'requirement rule: at least / between / switch; unreadable or missing value → REVIEW');

  // --- load the exports as the app does (one-sheet workbooks named after the file) ---
  const sheets = {}, images = [];
  for (const f of fs.readdirSync(dir).filter(f => !/answer_key|README/i.test(f))) {
    const buf = fs.readFileSync(path.join(dir, f));
    if (/\.png$/i.test(f)) { images.push({ name: f, mime: 'image/png', b64: buf.toString('base64'), sha256: await I.sha256(buf) }); continue; }
    const s = await X.readFile(f, buf), list = Object.entries(s), base = f.replace(/\.[^.]+$/, '');
    for (const [k, v] of list) sheets[list.length === 1 ? base : `${base} › ${k}`] = v;
  }
  ok(Object.keys(sheets).length === 11 && images.length === 1, `11 exports and 1 screenshot read (${Object.keys(sheets).length}, ${images.length})`);

  // --- settings: platform presets (Entra ID + code repository), the client's approvers, C7 in scope ---
  const S = I.clone(I.DEFAULT_SETTINGS);
  for (const e of Object.keys(S.mapping)) S.mapping[e] = { sheet: '', fields: {} };
  const changed = I.applyPreset(S, 'entra', 'git');
  ok(changed.length >= 4 && S.controls.C3.privileged_profiles.includes('Global Administrator') && S.controls.C7.requirements.length === 6 && S.platform.identity === 'entra', 'platform preset Entra ID + code repository: privileged roles, user types, 6 configuration requirements');
  const readme = fs.readFileSync(path.join(dir, 'README.txt'), 'utf8');
  S.controls.C1.authorised_approvers = readme.match(/C1 authorised approvers: (.*)/)[1].split(',').map(x => x.trim());
  S.controls.C7.enabled = true;
  S.engagement.client = 'Demo Payments SIA';

  // --- automatic mapping ---
  const ents = I.controlEntities(I.CONTROL_IDS);
  const am = I.autoMap(sheets, S, ents);
  for (const [e, m] of Object.entries(am.mapping)) S.mapping[e] = { sheet: m.sheet, fields: m.fields, ...(m.wide ? { wide: true } : {}) };
  const expect = { users: 'Entra_ID_users_export', employees: 'Workday_workers_export', user_locks: 'Entra_ID_audit_log_account_changes', access_requests: 'ServiceNow_access_requests', user_profiles: 'Entra_ID_role_assignments', privileged_approved: 'Privileged_roles_approved', transports: 'Bitbucket_pull_requests_payments-portal', changes: 'Jira_changes_export', job_runs: 'ADF_pipeline_runs', incidents: 'JiraSM_incidents_export', config: 'AD_default_domain_password_policy' };
  const wrong = Object.entries(expect).filter(([e, s]) => S.mapping[e].sheet !== s);
  ok(!wrong.length, 'auto-mapping picks the right export for every evidence type' + (wrong.length ? ': ' + wrong.map(([e]) => `${e}→${S.mapping[e].sheet}`).join(', ') : ''));
  ok(S.mapping.config.wide && S.mapping.users.fields.status === 'accountEnabled' && S.mapping.users.fields.email === 'mail' && S.mapping.transports.fields.reviewed_by === 'Approved by' && S.mapping.transports.fields.target === 'Destination branch', 'recognised: wide AD policy export, accountEnabled, mail, PR approvers, destination branch');
  const mp = I.mapEntities(sheets, S, ents);
  const checks = I.dataChecks(mp.entities, S, { ...mp, only: ents, required: [...new Set(I.CONTROL_IDS.flatMap(c => I.CONTROL_NEEDS[c]))] });
  ok(!checks.some(c => c.Status === 'FAIL' || c.Status === 'MISSING'), 'data checks: nothing missing');
  ok(mp.meta.employees.dateOrders.termination_date.order === 'MDY' && checks.some(c => c.Check === 'Leavers matched to user accounts' && /^0 leavers/.test(c.Detail)), 'Workday US dates detected as month/day; leavers matched to Entra accounts by e-mail');

  // --- full run with a simulated vision model reading the screenshot ---
  let visionCalls = 0;
  const fakeVision = async (url, o) => {
    const msg = JSON.parse(o.body).messages[0];
    if (!/read a screenshot/.test(msg.content)) throw new Error('unexpected call');
    visionCalls++;
    const ans = { system: 'bitbucket.org/demopay/payments-portal', date_shown: '15.12.2025 10:32', settings: [
      { setting: 'Pull request required to change the production branch', found: true, value: 'Enabled', quote: 'Prevent changes without a pull request Enabled' },
      { setting: 'Minimum approvals before merge', found: true, value: '2', quote: 'Minimum number of approvals 2' },
      { setting: 'Administrators can bypass the branch restrictions', found: true, value: 'Enabled', quote: 'Allow administrators to bypass Enabled' },
      { setting: 'MFA required for all users', found: false, value: '', quote: '' }] };
    return { ok: true, json: async () => ({ message: { content: JSON.stringify(ans) } }) };
  };
  S.ai.vision = true; S.ai.runs = 2;
  const run = await I.runControls(mp.entities, S, { avail: mp.avail, controls: I.CONTROL_IDS, images, fetch: fakeVision });
  const pops = run.populations;
  ok(!run.skipped.length && pops.C1 === 30 && pops.C2 === 25 && pops.C4 === 80 && pops.C5 === 80 && pops.C6 === 14 && pops.C7 === 6, 'all seven controls ran; populations ' + JSON.stringify(pops));
  ok(visionCalls === 2 && images.length === run.screenshots.length && run.screenshots[0].system.includes('bitbucket'), 'screenshot read twice (2 runs, consistency) by the local vision model');
  ok(run.derivation.C4.steps.some(s => /not merged \/ deployed/.test(s.step) && s.n === -13) && run.derivation.C4.steps.some(s => /not deployed to production/.test(s.step) && s.n === -20), 'pull requests: 13 declined / open and 20 merges into develop left out of the population');

  const keyBook = await X.readXlsx(fs.readFileSync(path.join(dir, 'ITGC_multisystem_answer_key_CONFIDENTIAL.xlsx')));
  const ev = I.evaluateAutomated(run, keyBook.Deviations);
  console.table(ev.map(e => ({ C: e.Control, Pop: e.Population, Key: e['Deviations in key'], Flagged: e.Flagged, TP: e.TP, FP: e.FP, FN: e.FN })));
  ok(ev.every(e => e.FN === 0) && ev.reduce((n, e) => n + e.TP, 0) === keyBook.Deviations.length, `recall 100%: all ${keyBook.Deviations.length} seeded deviations flagged across seven systems`);
  const keyset = new Set(keyBook.Deviations.map(k => k.control + '|' + I.normId(k.record_id)));
  const planted = keyBook.Expected_REVIEW_not_deviations, plantset = new Set(planted.map(k => k.control + '|' + I.normId(k.record_id)));
  const unexpected = run.items.filter(it => it.result !== 'PASS' && !keyset.has(it.control + '|' + I.normId(it.record_id)) && !plantset.has(it.control + '|' + I.normId(it.record_id)));
  ok(!unexpected.length, `no unexpected flags (${unexpected.map(i => i.control + ' ' + i.record_id + ': ' + i.reason).join(' / ').slice(0, 400) || 'none'})`);
  const notReview = planted.filter(p => run.items.find(i => i.control === p.control && I.normId(i.record_id) === I.normId(p.record_id))?.result !== 'REVIEW');
  ok(!notReview.length, `all ${planted.length} planted ambiguous records sent to REVIEW${notReview.length ? ' – not: ' + notReview.map(p => p.control + ' ' + p.record_id).join(', ') : ''}`);

  // --- the new rules, item by item ---
  const find = (c, idv) => run.items.find(i => i.control === c && I.normId(i.record_id) === I.normId(idv));
  const selfMergedReviewed = run.items.find(i => i.control === 'C5' && i.result === 'PASS' && /approved by independent reviewer/.test(i.attributes[0].detail));
  ok(!!selfMergedReviewed, 'C5: author merged own pull request after an independent approval → PASS (' + selfMergedReviewed?.record_id + ')');
  ok(find('C5', '1064')?.result === 'EXCEPTION' && find('C5', '1070')?.result === 'REVIEW', 'C5: self-approval → EXCEPTION; merge by the pipeline service account without approval → REVIEW');
  ok(run.limitations.C1.some(l => l.id === 'C' && l.partial), 'C1: Entra ID has no "created by" → independence reported as a limitation, the rest of attribute C tested');
  ok(find('C4', '1040')?.reason.includes('12 day(s) after import') || /12 day/.test(find('C4', '1040')?.reason || ''), 'C4: emergency change approved 12 days after the merge → EXCEPTION');
  const c7 = n => find('C7', n);
  ok(c7('Account lockout threshold')?.result === 'EXCEPTION' && /configuration export/.test(c7('Account lockout threshold').reason) && c7('Minimum password length')?.result === 'PASS', 'C7: export values judged by rule (lockout threshold 0 → EXCEPTION; length 12 → PASS)');
  ok(c7('Minimum approvals before merge')?.result === 'REVIEW' && /not passed automatically/.test(c7('Minimum approvals before merge').reason) && c7('Administrators can bypass the branch restrictions')?.result === 'EXCEPTION', 'C7: AI reading that meets the requirement → REVIEW (never PASS); AI reading that fails → EXCEPTION');
  // The auditor records the value seen: the rule decides, the result changes.
  const item = c7('Minimum approvals before merge');
  I.applyObserved(item, S, '2');
  ok(item.result === 'PASS' && /seen by the auditor/.test(item.attributes.find(a => a.id === 'A').detail), 'C7: auditor records "Value seen" = 2 → rule gives PASS');
  I.applyObserved(item, S, '0');
  ok(item.result === 'EXCEPTION', 'C7: "Value seen" = 0 → EXCEPTION');
  I.applyObserved(item, S, '');
  ok(item.result === 'REVIEW', 'C7: value removed → back to the AI proposal (REVIEW)');

  // --- without the vision model: screenshots are not read, never passed ---
  S.ai.vision = false;
  const run2 = await I.runControls(mp.entities, S, { avail: mp.avail, controls: ['C7'], images, fetch: async () => { throw new Error('must not be called'); } });
  ok(run2.items.filter(i => /not read automatically/.test(i.reason)).length === 4 && run2.items.every(i => i.result !== 'PASS' || /export/.test(i.attributes[0].detail)) && run2.limitations.C7.some(l => l.partial), 'vision off: the 4 settings not in the export go to REVIEW for the auditor to read; limitation reported');
  // External AI address: refused without consent, also for screenshots.
  const S3 = I.clone(S); S3.ai.vision = true; S3.ai.url = 'https://vision.example.com';
  let blocked = false; try { await I.runControls(mp.entities, S3, { avail: mp.avail, controls: ['C7'], images, fetch: fakeVision }); } catch (e) { blocked = /not on this computer/.test(e.message); }
  ok(blocked, 'screenshots are never sent to a non-local model without explicit consent');

  // --- AI judgement proposals for flagged items ---
  const flaggedItem = find('C2', readme && run.items.find(i => i.control === 'C2' && /disable date is not in the evidence/.test(i.reason))?.record_id);
  const answer = obj => async () => ({ ok: true, json: async () => ({ message: { content: JSON.stringify(obj) } }) });
  const pA = await I.judgeItem(flaggedItem, S.ai, { fetch: answer({ proposal: 'Not an exception', rationale: 'Disabled in time.', evidence_quote: 'disabled on 3 March as per HR ticket', missing_evidence: '' }) });
  ok(pA.proposal === 'More information needed' && /Downgraded/.test(pA.rationale), 'judgement: "Not an exception" quoting evidence that does not exist → downgraded to "More information needed"');
  const pB = await I.judgeItem(flaggedItem, S.ai, { comment: 'Audit log export from Entra ID shows Disable account on the day after termination.', fetch: answer({ proposal: 'Not an exception', rationale: 'The auditor obtained the disable date.', evidence_quote: 'Disable account on the day after termination', missing_evidence: '' }) });
  ok(pB.proposal === 'Not an exception' && pB.ok, 'judgement: proposal supported by the auditor\'s evidence note is kept (still only a proposal)');
  const pC = await I.judgeItem(flaggedItem, S.ai, { fetch: answer({ proposal: 'Approve it', rationale: 'x' }) });
  ok(pC.proposal === 'More information needed', 'judgement: an answer that is not one of the three decisions → "More information needed"');
  const ag = I.judgementAgreement({ 'C2|a': { decision: 'Not an exception', ai: pB, aiAccepted: true }, 'C2|b': { decision: 'Confirmed exception', ai: pA }, 'C2|c': { decision: '', ai: pA } });
  ok(ag && ag.rows.length === 2 && ag.summary['Percent agreement'] === 0.5, 'thesis metric: agreement between AI proposals and auditor decisions (' + JSON.stringify(ag?.summary) + ')');

  // --- Alignment with the thesis draft (v7) ---
  // Table 2.2: control names, IT process and audit judgement level in the control catalogue.
  ok(I.CONTROL_IDS.every(c => I.CONTROLS[c].process && I.CONTROLS[c].judgement) && I.CONTROLS.C5.name === 'Developers do not deploy their own changes to production' && I.CONTROLS.C4.judgement.startsWith('High'), 'control catalogue follows thesis Table 2.2 (names, IT process, audit judgement)');
  // 3.8: AI-assisted column mapping of an unknown export – only real, unused columns; mapped fields untouched.
  const odd = [{ Persnr: '1001', Login: 'jdoe', Austritt: '2025-03-01' }, { Persnr: '1002', Login: 'asmith', Austritt: '' }]; odd.meta = { columns: ['Persnr', 'Login', 'Austritt'] };
  let sentPrompt = '';
  const mapAns = async (url, req) => { sentPrompt = JSON.parse(req.body).messages[0].content; return { ok: true, json: async () => ({ message: { content: JSON.stringify({ mapping: { employee_id: 'Persnr', termination_date: 'Austritt', hire_date: 'Eintritt', user_id: 'Login' }, confidence: { employee_id: 'high', termination_date: 'medium' } }) } }) }; };
  const amp = await I.aiMapColumns('employees', odd, S.ai, { current: { user_id: 'Login' }, fetch: mapAns });
  ok(amp.ok && amp.proposals.employee_id?.column === 'Persnr' && amp.proposals.termination_date?.column === 'Austritt' && !amp.proposals.hire_date && !amp.proposals.user_id && amp.rejected.length === 1 && /jdoe/.test(sentPrompt),
    'AI column mapping: proposes real columns only, invented column rejected, already mapped field untouched');
  const amExt = await I.aiMapColumns('employees', odd, { ...S.ai, url: 'https://llm.example.com' }, { fetch: mapAns });
  ok(!amExt.ok && /not on this computer/.test(amExt.error), 'AI column mapping: a non-local model is refused without consent');
  // 2.3.2: manual conclusions pass / not pass / investigation required, strict and lenient count.
  const mrows = [['X1', 'Investigation required'], ['X2', 'Pass'], ['X3', 'Not pass']].map(([rid, c]) => ({ Participant: 'P1', Control: 'C2', 'Record ID': rid, Conclusion: c, Minutes: 10 }));
  const len = I.evaluateManual(mrows, [{ control: 'C2', record_id: 'X1' }], { C2: 3 }).perf[0], str = I.evaluateManual(mrows, [{ control: 'C2', record_id: 'X1' }], { C2: 3 }, true).perf[0];
  ok(len['Sample TP'] === 1 && len['Sample FP'] === 1 && str['Sample TP'] === 0 && str['Sample FN'] === 1 && len['Investigation required'] === 1 && len['Not pass'] === 1, 'manual results: "Investigation required" counts as flagged in the lenient count only');
  // 4.3: review workload of the tool per control.
  const evW = I.evaluateAutomated(run, keyBook.Deviations).find(x => x.Control === 'C2');
  ok(evW['Items for auditor review'] === evW.EXCEPTION + evW.REVIEW + evW['NOT TESTED'] && evW['Review share'] === evW['Items for auditor review'] / evW.Population, `review workload reported: C2 ${evW['Items for auditor review']} of ${evW.Population} items to review`);
  // 1.9: C2 deadline in business days with a public-holiday calendar (Easter 2025).
  const c2 = async (basis, holidays) => { const S2 = I.clone(I.DEFAULT_SETTINGS); Object.assign(S2.controls.C2, { day_basis: basis, holidays }); const rr = await I.runControls({ employees: [{ employee_id: 'E1', user_id: 'U1', termination_date: I.parseDate('2025-04-17') }], users: [{ user_id: 'U1', lock_date: I.parseDate('2025-04-23'), last_logon: null }] }, S2, { controls: ['C2'] }); return rr.items[0].attributes.find(a => a.id === 'B'); };
  const bCal = await c2('calendar', []), bBusNo = await c2('business', []), bBusHol = await c2('business', ['2025-04-18', '2025-04-21']);
  ok(bCal.result === 'EXCEPTION' && bBusNo.result === 'REVIEW' && /holiday/.test(bBusNo.detail) && bBusHol.result === 'PASS' && /2 business day/.test(bBusHol.detail), 'C2 business days: 6 calendar days → EXCEPTION; 4 business days without holiday calendar → REVIEW; with Easter holidays 2 → PASS');

  // --- workpapers for every control, incl. C7 with the screenshot listed ---
  run.id = 'run-test'; run.started = '2026-01-20 10:00:00'; run.log = { 'Run ID': run.id, 'Settings fingerprint': 'test', 'Results fingerprint': 'test' };
  for (const c of run.controls) {
    const wb = W.build(c, { run, settings: S, decisions: {}, checks, mapped: mp, files: [], images, auditor: 'TEST', entities: mp.entities, ITGC: I, XLSX_LITE: X });
    const bytes = X.writeBook(wb), back = await X.readXlsx(bytes), xml = Buffer.from(bytes).toString('utf8');
    ok(back['Testing table'].length === pops[c] && (c !== 'C7' || /Bitbucket_branch_restrictions_main\.png/.test(xml)), `${c} workpaper (${pops[c]} rows)${c === 'C7' ? ' lists the screenshot with its SHA-256' : ''}`);
  }
  console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
