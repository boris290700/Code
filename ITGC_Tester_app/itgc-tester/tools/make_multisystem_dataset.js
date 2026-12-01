// Builds a synthetic MULTI-SYSTEM dataset for FY2025: a fictitious company "Demo Payments SIA"
// whose payments portal uses
//   Microsoft Entra ID (user accounts, role assignments, audit log)   – C1, C2, C3
//   Workday (HR workers incl. leavers)                                 – C2
//   ServiceNow (access requests)                                       – C1
//   Bitbucket (pull requests) + Jira (change issues)                   – C4, C5
//   Azure Data Factory (pipeline runs) + Jira Service Management       – C6
//   Active Directory password policy export + a Bitbucket screenshot  – C7
// It plants 27 deviations (the answer key, first sheet) and 11 records that are NOT deviations
// but must go to REVIEW (second sheet). Everything is invented; names are made up.
// The screenshot is rendered with a headless Edge / Chrome if one is installed.
// Run:  node tools/make_multisystem_dataset.js
const fs = require('fs'), path = require('path');
const X = require('../src/xlsx.js');
const root = path.join(__dirname, '..');
const out = path.join(root, 'sample_data', 'multisystem_FY2025');
fs.mkdirSync(out, { recursive: true });

// ---------- small helpers ----------
// Fixed pseudo-random numbers, so the dataset is the same every time it is generated.
let seed = 20251231; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const addDays = (d, n) => new Date(Date.parse(d.slice(0, 10) + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const z = (d, hh = 8, mm = 0) => `${d}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`;           // Entra / ADF style
const plus00 = (d, hh = 14, mm = 0) => `${d}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+00:00`; // Bitbucket style
const us = d => d ? `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}` : '';                                         // Workday MM/DD/YYYY
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const jira = (d, hh = 9, mm = 0) => { if (!d) return ''; const h12 = hh % 12 || 12; return `${+d.slice(8, 10)}/${MON[+d.slice(5, 7) - 1]}/${d.slice(2, 4)} ${h12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`; }; // Jira dd/MMM/yy h:mm AM
const snow = (d, hh = 10, mm = 0) => d ? `${d} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00` : '';  // ServiceNow
// CSV writer. quoteAll = PowerShell Export-Csv style (every field in quotes).
const csv = (rows, quoteAll = false) => rows.map(r => r.map(v => { const s = v === null || v === undefined ? '' : String(v); return quoteAll || /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n') + '\r\n';
const write = (name, text) => fs.writeFileSync(path.join(out, name), text, 'utf8');
const hex = n => { let s = ''; for (let i = 0; i < 32; i++) s += '0123456789abcdef'[Math.floor(rnd() * 16)]; return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`; };
const deviations = [], planted = [];
const dev = (control, record_id, type, description) => deviations.push({ control, record_id, deviation_type: type, description });
const plant = (control, record_id, why) => planted.push({ control, record_id, expected: 'REVIEW', why });

// ---------- people ----------
const FIRST = ['Anna', 'Janis', 'Liga', 'Martins', 'Peteris', 'Ilze', 'Karlis', 'Eva', 'Andris', 'Laura', 'Edgars', 'Zane', 'Roberts', 'Inese', 'Maris', 'Dace', 'Toms', 'Baiba', 'Uldis', 'Kristine', 'Arturs', 'Sandra', 'Raivis', 'Agnese', 'Valdis', 'Elina', 'Gatis', 'Marta', 'Juris', 'Ieva'];
const LAST = ['Berzina', 'Ozols', 'Kalnina', 'Liepa', 'Zarins', 'Vitola', 'Krumins', 'Jansone', 'Abols', 'Silina', 'Grava', 'Lacis', 'Eglite', 'Strods', 'Balode', 'Krauze', 'Purins', 'Dzene', 'Rozitis', 'Upite', 'Sproge', 'Viksna', 'Murnieks', 'Klava'];
const people = [], seen = new Set();
for (let i = 0; people.length < 148; i++) {
  const f = FIRST[i % FIRST.length], l = LAST[(i * 7 + Math.floor(i / FIRST.length)) % LAST.length], upn = `${f}.${l}@demopay.lv`.toLowerCase();
  if (seen.has(upn)) continue; seen.add(upn);
  people.push({ n: people.length, first: f, last: l, upn, worker: 'W' + (10001 + people.length) });
}
const P = i => people[i];
// Fixed roles (index in "people"): approvers, IT staff, developers. Everyone else is a regular employee.
const MANAGERS = [0, 1, 2, 3].map(i => P(i).upn);          // authorised approvers of access requests
const TEAM_LEAD = P(4).upn;                                // approves sometimes, but is NOT authorised
const ADMIN = P(5), ADMIN2 = P(6), SECOFF = P(7), HELPDESK = P(8), ROGUE_GA = P(9), ROGUE_PRA = P(10);
const DEVS = [11, 12, 13, 14, 15].map(i => P(i).upn);
const CAB = P(2).upn, PRODUCT_OWNER = P(0).upn;

// Existing employees (index 0–119) were hired 2015–2024; index 120–147 are the 2025 new hires.
people.forEach(p => {
  if (p.n < 120) { p.hire = iso(2015 + (p.n % 10), 1 + (p.n % 12), 1 + (p.n % 27)); }
  else { const k = p.n - 120; p.hire = iso(2025, 2 + Math.floor(k / 3), 3 + (k % 3) * 9); }
  p.created = p.hire; p.enabled = true; p.term = null;
  p.lastSignIn = addDays('2025-11-20', Math.floor(rnd() * 35));
});
// Leavers in 2025: 25 regular employees (index 30–54); 5 leavers in 2024 (index 60–64).
const leavers = people.slice(30, 55), old = people.slice(60, 65);
leavers.forEach((p, k) => { p.term = iso(2025, 1 + Math.floor(k / 2.2), 4 + (k * 5) % 22); p.enabled = false; p.disableDelay = k % 3; p.lastSignIn = addDays(p.term, -(1 + k % 6)); });
old.forEach((p, k) => { p.term = iso(2024, 3 + k, 10 + k); p.enabled = false; p.disableDelay = 1; p.lastSignIn = addDays(p.term, -2); });

// ---- C2 deviations and planted review items ----
const L = i => leavers[i];
L(3).disableDelay = 6; dev('C2', L(3).upn, 'Access removed late', 'Account disabled 6 days after termination (allowed 3).');
L(8).disableDelay = 9; dev('C2', L(8).upn, 'Access removed late', 'Account disabled 9 days after termination (allowed 3).');
L(5).term = '2025-06-18'; L(5).enabled = true; L(5).disableDelay = null; L(5).lastSignIn = '2025-06-17'; dev('C2', L(5).upn, 'Access not removed', 'Account still enabled at period end, no disable event.');
L(11).disableDelay = 1; L(11).lastSignIn = addDays(L(11).term, 1); dev('C2', L(11).upn, 'Logon after termination', 'Sign-in on the day after termination.');
L(14).reEnabled = 9; L(14).enabled = true; dev('C2', L(14).upn, 'Access not removed', 'Disabled one day after termination, re-enabled 9 days later and still enabled.');
L(17).noEmail = true; plant('C2', L(17).worker, 'Leaver without a work e-mail in Workday – the account cannot be identified automatically.');
L(20).disableDelay = null; plant('C2', L(20).upn, 'Account disabled (accountEnabled = False) but no disable event in the audit log (retention) – date unknown.');
L(24).term = '2025-12-30'; L(24).enabled = true; L(24).disableDelay = null; L(24).lastSignIn = '2025-12-29'; plant('C2', L(24).upn, 'Terminated 30 Dec 2025, account still enabled at extraction – within the 3 allowed days; obtain evidence after period end.');

// ---------- Entra ID users (C1, C2, C3) ----------
const guests = [
  { upn: 'sintija.mezs_partner.lv#EXT#@demopay.onmicrosoft.com', first: 'Sintija', last: 'Mezs (Partner SIA)', created: '2025-04-07', guest: true },
  { upn: 'oskars.kalns_audit-consult.com#EXT#@demopay.onmicrosoft.com', first: 'Oskars', last: 'Kalns (Audit Consult)', created: '2025-09-15', guest: true },
];
guests.forEach(g => { g.enabled = true; g.lastSignIn = addDays(g.created, 20); });
const service = [{ upn: 'svc-backup@demopay.lv', first: 'Backup', last: 'Service', created: '2020-05-04', enabled: true, lastSignIn: '' }, { upn: 'svc-reporting@demopay.lv', first: 'Reporting', last: 'Service', created: '2021-02-11', enabled: true, lastSignIn: '' }];
{
  const rows = [['id', 'displayName', 'userPrincipalName', 'mail', 'userType', 'accountEnabled', 'createdDateTime', 'lastSignInDateTime', 'department', 'jobTitle']];
  for (const p of people) rows.push([hex(), `${p.first} ${p.last}`, p.upn, p.upn, 'Member', p.enabled ? 'True' : 'False', z(p.created, 8, 15), p.lastSignIn ? z(p.lastSignIn, 9, 30) : '', pick(['Finance', 'Operations', 'IT', 'Sales', 'Payments']), pick(['Specialist', 'Analyst', 'Manager', 'Engineer'])]);
  for (const g of guests) rows.push([hex(), `${g.first} ${g.last}`, g.upn, g.upn.replace(/_(.*)#EXT#.*/, '@$1'), 'Guest', 'True', z(g.created, 11, 0), z(g.lastSignIn, 10, 0), 'External', 'Consultant']);
  for (const s of service) rows.push([hex(), `${s.first} ${s.last}`, s.upn, '', 'Member', 'True', z(s.created, 7, 0), '', 'IT', 'Service account']);
  write('Entra_ID_users_export.csv', '\ufeff' + csv(rows));
}

// ---------- Workday HR export (C2) ----------
{
  const rows = [['Worker ID', 'Worker', 'Work Email', 'Hire Date', 'Termination Date', 'Termination Reason']];
  for (const p of people) rows.push([p.worker, `${p.first} ${p.last}`, p.noEmail ? '' : p.upn, us(p.hire), us(p.term), p.term ? pick(['Resignation', 'End of contract', 'Retirement']) : '']);
  write('Workday_workers_export.csv', csv(rows));
}

// ---------- Entra ID audit log: disable / enable events (C2) ----------
{
  const head = ['Date (UTC)', 'Service', 'Category', 'Activity', 'Status', 'Target', 'Initiated by (actor)'], rows = [];
  for (const p of [...leavers, ...old]) {
    if (p.disableDelay === null || p.disableDelay === undefined) continue;
    const d = addDays(p.term, p.disableDelay);
    rows.push([z(d, 17, 5), 'Core Directory', 'UserManagement', 'Disable account', 'Success', p.upn, ADMIN.upn]);
    if (p.reEnabled) rows.push([z(addDays(d, p.reEnabled), 8, 40), 'Core Directory', 'UserManagement', 'Enable account', 'Success', p.upn, HELPDESK.upn]);
  }
  for (const p of people.slice(120)) rows.push([z(p.created, 8, 10), 'Core Directory', 'UserManagement', 'Add user', 'Success', p.upn, ADMIN.upn]);
  for (let k = 0; k < 40; k++) rows.push([z(iso(2025, 1 + (k % 12), 1 + (k % 27)), 12, 0), 'Core Directory', 'UserManagement', 'Update user', 'Success', P(20 + k).upn, ADMIN.upn]);
  rows.sort((a, b) => a[0] < b[0] ? -1 : 1);   // in date order, as the portal exports it
  write('Entra_ID_audit_log_account_changes.csv', csv([head, ...rows]));
}

// ---------- ServiceNow access requests (C1) ----------
{
  const newcomers = [...people.slice(120), ...guests];
  const rows = [];
  let num = 10001;
  newcomers.forEach((p, k) => {
    const rec = { num: 'RITM00' + (num++), user: p.upn, item: p.guest ? 'Guest access – payments portal' : 'New employee – standard access', opened: addDays(p.created, -6), approval: 'Approved', approver: MANAGERS[k % 4], set: snow(addDays(p.created, -(1 + k % 4)), 10, 15), state: 'Closed Complete', comments: 'Approval requested from line manager; approved in ServiceNow.' };
    rows.push(rec); p.ticket = rec;
  });
  const NC = i => newcomers[i];
  // C1 deviations
  rows.splice(rows.indexOf(NC(4).ticket), 1); dev('C1', NC(4).upn, 'No access request', 'New user created without an access request.');
  rows.splice(rows.indexOf(guests[1].ticket), 1); dev('C1', guests[1].upn, 'No access request', 'Guest user invited without an access request.');
  NC(9).ticket.approval = 'Rejected'; NC(9).ticket.state = 'Closed Incomplete'; NC(9).ticket.comments = 'Rejected by line manager – role not needed.'; dev('C1', NC(9).upn, 'Request not approved', 'Request rejected, account created anyway.');
  NC(13).ticket.approver = TEAM_LEAD; dev('C1', NC(13).upn, 'Unauthorised approver', 'Approved by a team lead who is not an authorised approver.');
  NC(18).ticket.set = snow(addDays(NC(18).created, 3), 16, 0); dev('C1', NC(18).upn, 'Approved after creation', 'Approval given 3 days after the account was created.');
  NC(22).ticket.set = ''; plant('C1', NC(22).upn, 'Approver recorded but the approval date is empty in the export – inspect the ticket.');
  // Noise: requests for existing employees (role changes) – not part of the C1 population.
  for (let k = 0; k < 15; k++) rows.push({ num: 'RITM00' + (num++), user: P(40 + k).upn, item: 'Additional role – reporting', opened: iso(2025, 1 + (k % 12), 10), approval: 'Approved', approver: MANAGERS[k % 4], set: snow(iso(2025, 1 + (k % 12), 11)), state: 'Closed Complete', comments: 'Role change approved.' });
  const sheet = [['Number', 'Requested for', 'Item', 'Opened', 'Approval', 'Approver', 'Approval set', 'State', 'Comments and Work notes'], ...rows.map(r => [r.num, r.user, r.item, snow(r.opened, 9, 0), r.approval, r.approver, r.set, r.state, r.comments])];
  fs.writeFileSync(path.join(out, 'ServiceNow_access_requests.xlsx'), X.writeXlsx([{ name: 'Page 1', rows: sheet.slice(1).map(r => Object.fromEntries(sheet[0].map((h, i) => [h, r[i]]))) }]));
}

// ---------- Entra ID role assignments + approved privileged list (C3) ----------
{
  const rows = [['Role', 'Principal name', 'Principal type', 'Assignment type', 'Start time']];
  const add = (role, p, type = 'Active') => rows.push([role, p.upn, 'User', type, z('2024-06-03', 9, 0)]);
  add('Global Administrator', ADMIN); add('User Administrator', ADMIN2); add('Global Administrator', ADMIN2, 'Eligible');
  add('Security Administrator', SECOFF); add('Helpdesk Administrator', HELPDESK);
  add('Global Administrator', ROGUE_GA); add('Privileged Role Administrator', ROGUE_PRA);
  add('Global Administrator', old[0]);                       // disabled 2024 leaver – not in the active population
  for (let k = 0; k < 12; k++) add(pick(['Reports Reader', 'Message Center Reader', 'Usage Summary Reports Reader']), P(70 + k));
  write('Entra_ID_role_assignments.csv', csv(rows));
  dev('C3', ROGUE_GA.upn, 'Unapproved privileged role', 'Global Administrator not on the approved privileged list.');
  dev('C3', ROGUE_PRA.upn, 'Unapproved privileged role', 'Privileged Role Administrator not on the approved privileged list.');
  plant('C3', ADMIN2.upn, 'Approved for User Administrator only, but also eligible for Global Administrator – confirm the approval.');
  const appr = [[ADMIN, 'Global Administrator'], [ADMIN2, 'User Administrator'], [SECOFF, 'Security Administrator'], [HELPDESK, 'Helpdesk Administrator'], [old[0], 'Global Administrator']]
    .map(([p, r]) => ({ 'User principal name': p.upn, 'Role': r, 'Approved by': 'CISO – ' + P(3).upn, 'Approval date': '2024-05-28' }));
  fs.writeFileSync(path.join(out, 'Privileged_roles_approved.xlsx'), X.writeXlsx([{ name: 'Approved admins', rows: appr }]));
}

// ---------- Bitbucket pull requests + Jira changes (C4, C5) ----------
{
  const UAT = ['UAT passed – sign-off by Finance key user attached.', 'User acceptance testing completed by Payments key user, evidence attached.', 'Tested in QAS by business, screenshots attached.'];
  const prs = [], jiraRows = [];
  const pr = (id, o) => { const p = { id, author: DEVS[id % 5], reviewers: [DEVS[(id + 1) % 5]], state: 'MERGED', dest: 'main', key: `PAY-${id - 900}`, summary: pick(['Fix rounding of fees', 'Add SEPA export field', 'Improve login audit trail', 'Update FX rate import', 'Refactor invoice PDF', 'Validate IBAN checksum', 'Speed up statement load']), ...o }; p.mergedBy = p.mergedBy ?? (id % 3 === 0 ? p.reviewers[0] : p.author); prs.push(p); return p; };
  // 80 pull requests merged into main during 2025 (IDs 1001–1080).
  for (let k = 1; k <= 80; k++) {
    const id = 1000 + k, merged = iso(2025, 1 + Math.floor((k - 1) / 7), 6 + ((k * 3) % 21));
    const p = pr(id, { merged });
    p.jira = { key: p.key, type: k % 10 === 0 ? 'Emergency Change' : 'Change', approver: k % 2 ? CAB : PRODUCT_OWNER, approved: k % 10 === 0 ? '' : addDays(merged, -(1 + k % 3)), pir: k % 10 === 0 ? addDays(merged, 1 + k % 2) : '', uat: UAT[k % 3] };
  }
  const byId = id => prs.find(p => p.id === id);
  // C4 deviations
  byId(1003).title = 'Hotfix typo in invoice footer'; byId(1003).jira = null; dev('C4', '1003', 'No change ticket', 'Pull request title has no Jira key; no change ticket.');
  byId(1011).title = 'Update third-party dependencies'; byId(1011).jira = null; dev('C4', '1011', 'No change ticket', 'Pull request title has no Jira key; no change ticket.');
  byId(1019).key = 'PAY-999'; byId(1019).jira = null; dev('C4', '1019', 'Change ticket not found', 'Jira key PAY-999 does not exist in the Jira export.');
  byId(1027).jira.approved = addDays(byId(1027).merged, 2); dev('C4', '1027', 'Approved after deployment', 'Change approved 2 days after the merge to main.');
  byId(1035).jira.approver = byId(1035).author; dev('C4', '1035', 'Approved by the developer', 'Jira change approved by the pull request author.');
  byId(1040).jira.pir = addDays(byId(1040).merged, 12); dev('C4', '1040', 'Late emergency approval', 'Emergency change approved 12 days after the merge (allowed 5).');
  byId(1046).jira.uat = 'Tested by developer in DEV.'; dev('C4', '1046', 'No user acceptance test', 'Only developer testing documented.');
  byId(1052).jira.uat = 'UAT pending – business sign-off outstanding.'; plant('C4', '1052', 'Test note mentions UAT but says it is pending – auditor to judge.');
  // C5 deviations: author merged own change without independent approval
  Object.assign(byId(1058), { mergedBy: byId(1058).author, reviewers: [] }); dev('C5', '1058', 'Self-merge without approval', 'Author merged own pull request with no approval.');
  Object.assign(byId(1064), { mergedBy: byId(1064).author, reviewers: [byId(1064).author] }); dev('C5', '1064', 'Self-approval', 'Author approved and merged own pull request.');
  Object.assign(byId(1070), { mergedBy: 'bitbucket-pipelines', reviewers: [] }); plant('C5', '1070', 'Merged by the pipeline service account without recorded approval – identify who triggered it.');
  // Not part of the population: merges into develop, declined / open pull requests, merges in 2024.
  for (let k = 1; k <= 20; k++) pr(2000 + k, { dest: 'develop', merged: iso(2025, 1 + (k % 12), 5 + k), key: `PAY-${500 + k}` });
  for (let k = 1; k <= 8; k++) pr(3000 + k, { state: 'DECLINED', merged: '', mergedBy: '', key: `PAY-${600 + k}` });
  for (let k = 1; k <= 5; k++) pr(3100 + k, { state: 'OPEN', merged: '', mergedBy: '', key: `PAY-${700 + k}` });
  for (let k = 0; k < 6; k++) pr(900 + k, { merged: iso(2024, 12, 2 + k * 3), key: `PAY-${800 + k}` });
  const rows = [['Pull request ID', 'Title', 'Author', 'State', 'Destination branch', 'Created', 'Merged on', 'Merged by', 'Approved by']];
  for (const p of prs) rows.push([p.id, p.title || `${p.key} ${p.summary}`, p.author, p.state, p.dest, plus00(p.merged ? addDays(p.merged, -2) : '2025-06-01', 10, 0), p.merged ? plus00(p.merged, 14, 0) : '', p.mergedBy, p.reviewers.join(', ')]);
  write('Bitbucket_pull_requests_payments-portal.csv', csv(rows));
  for (const p of prs) if (p.jira) jiraRows.push([p.jira.key, p.jira.type, `${p.summary}`, 'Done', p.author, p.jira.approver, jira(p.jira.approved, 9, 30), jira(p.jira.pir, 11, 0), p.jira.uat]);
  write('Jira_changes_export.csv', csv([['Issue key', 'Issue Type', 'Summary', 'Status', 'Reporter', 'Approver', 'Approved', 'Post-implementation review', 'UAT evidence'], ...jiraRows]));
}

// ---------- Azure Data Factory pipeline runs + Jira Service Management incidents (C6) ----------
{
  const PIPES = ['pl_ingest_bank_statements', 'pl_load_gl_postings', 'pl_sync_customer_master'];
  const runs = [], incidents = [];
  for (let d = '2024-12-25'; d <= '2025-12-31'; d = addDays(d, 1)) PIPES.forEach((p, i) => runs.push({ id: hex(), pipe: p, start: z(d, 2 + i, 0), status: 'Succeeded' }));
  // 14 failures in 2025 (plus one in December 2024, outside the period).
  const failDays = ['2025-01-14', '2025-02-03', '2025-02-27', '2025-03-19', '2025-04-08', '2025-05-12', '2025-06-02', '2025-06-30', '2025-07-21', '2025-08-11', '2025-09-04', '2025-10-06', '2025-11-17', '2025-12-09'];
  const fails = failDays.map((d, k) => { const r = runs.find(x => x.start.startsWith(d) && x.pipe === PIPES[k % 3]); r.status = k % 5 === 4 ? 'Cancelled' : 'Failed'; return r; });
  runs.find(x => x.start.startsWith('2024-12-28')).status = 'Failed';
  const FIX = ['Source file arrived late – pipeline rerun successfully, totals reconciled.', 'Gateway timeout – run restarted, row counts reconciled with the source.', 'Expired service principal secret renewed; pipeline reprocessed for the day.'];
  fails.forEach((r, k) => { const d = r.start.slice(0, 10); incidents.push({ key: `OPS-${2101 + k}`, summary: `ADF failure ${r.pipe}`, run: r.id, created: jira(d, 6, 30), resolved: jira(addDays(d, 1), 15, 0), status: 'Done', notes: FIX[k % 3] }); });
  const inc = k => incidents.find(i => i.run === fails[k].id);
  incidents.splice(incidents.indexOf(inc(3)), 1); dev('C6', fails[3].id, 'No incident', 'Failed pipeline run without an incident.');
  incidents.splice(incidents.indexOf(inc(9)), 1); dev('C6', fails[9].id, 'No incident', 'Failed pipeline run without an incident.');
  Object.assign(inc(5), { status: 'In Progress', resolved: '' }); dev('C6', fails[5].id, 'Incident not resolved', 'Incident still in progress at extraction.');
  inc(7).notes = 'Closed - no action.'; dev('C6', fails[7].id, 'Resolution not documented', 'Incident closed without action.');
  Object.assign(inc(11), { status: 'Resolved', notes: 'Rerun pending – waiting for the source system.' }); plant('C6', fails[11].id, 'Resolution mentions a rerun but says it is pending – auditor to judge.');
  incidents.push({ key: 'OPS-2050', summary: 'Password reset request', run: '', created: jira('2025-03-03', 10, 0), resolved: jira('2025-03-03', 11, 0), status: 'Done', notes: 'Password reset.' });
  write('ADF_pipeline_runs.csv', csv([['Pipeline name', 'Run ID', 'Run start', 'Status'], ...runs.map(r => [r.pipe, r.id, r.start, r.status])]));
  write('JiraSM_incidents_export.csv', csv([['Issue key', 'Summary', 'Pipeline run ID', 'Created', 'Resolved', 'Status', 'Resolution notes'], ...incidents.map(i => [i.key, i.summary, i.run, i.created, i.resolved, i.status, i.notes])]));
}

// ---------- C7: AD password policy export (wide, PowerShell style) + Bitbucket screenshot ----------
{
  const hdrs = ['ComplexityEnabled', 'DistinguishedName', 'LockoutDuration', 'LockoutObservationWindow', 'LockoutThreshold', 'MaxPasswordAge', 'MinPasswordAge', 'MinPasswordLength', 'objectClass', 'PasswordHistoryCount', 'ReversibleEncryptionEnabled'];
  const vals = ['True', 'DC=demopay,DC=local', '00:30:00', '00:30:00', '0', '90.00:00:00', '1.00:00:00', '12', 'domainDNS', '24', 'False'];
  write('AD_default_domain_password_policy.csv', '#TYPE Microsoft.ActiveDirectory.Management.ADDefaultDomainPasswordPolicy\r\n' + csv([hdrs, vals], true));
  dev('C7', 'Account lockout threshold', 'Setting not compliant', 'LockoutThreshold = 0: accounts are never locked after failed logons (required 1–10).');
  dev('C7', 'Administrators can bypass the branch restrictions', 'Setting not compliant', 'Screenshot: administrators may bypass the branch restrictions on main.');
  plant('C7', 'MFA required for all users', 'Not in the export and not in the screenshot – obtain evidence (Entra ID security defaults / conditional access).');
  plant('C7', 'Pull request required to change the production branch', 'Read from the screenshot by the AI and compliant – a value read only by the AI must be confirmed by the auditor.');
  plant('C7', 'Minimum approvals before merge', 'Read from the screenshot by the AI and compliant – a value read only by the AI must be confirmed by the auditor.');
}

// ---------- answer key and README ----------
fs.writeFileSync(path.join(out, 'ITGC_multisystem_answer_key_CONFIDENTIAL.xlsx'), X.writeXlsx([{ name: 'Deviations', rows: deviations }, { name: 'Expected_REVIEW_not_deviations', rows: planted }]));
const count = c => deviations.filter(d => d.control === c).length;
write('README.txt', `Synthetic multi-system dataset FY2025 ("Demo Payments SIA", payments portal), generated by tools/make_multisystem_dataset.js.
Everything is invented. ${deviations.length} seeded deviations (answer key, first sheet: ${['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'].map(c => c + ' ' + count(c)).join(', ')}).
The second sheet lists ${planted.length} records that are NOT deviations but must go to REVIEW.

Systems and files:
- Entra_ID_users_export.csv            Microsoft Entra ID users (userPrincipalName, accountEnabled, createdDateTime ISO, lastSignInDateTime)
- Entra_ID_role_assignments.csv        Entra ID directory roles (Active / Eligible)
- Entra_ID_audit_log_account_changes.csv  audit log: Disable account / Enable account / Add user / Update user
- Privileged_roles_approved.xlsx       client list of approved admin roles (per role)
- Workday_workers_export.csv           HR workers incl. leavers, US dates MM/DD/YYYY, link by work e-mail
- ServiceNow_access_requests.xlsx      RITM access requests ("Requested for" = UPN)
- Bitbucket_pull_requests_payments-portal.csv  pull requests (state, destination branch, merged by, approved by); Jira key in the title
- Jira_changes_export.csv              Jira change issues, Jira date format 14/Mar/25 9:30 AM
- ADF_pipeline_runs.csv                Azure Data Factory pipeline runs (Failed / Cancelled)
- JiraSM_incidents_export.csv          Jira Service Management incidents linked by pipeline run ID
- AD_default_domain_password_policy.csv  Get-ADDefaultDomainPasswordPolicy | Export-Csv (wide, one column per setting)
- Bitbucket_branch_restrictions_main.png  screenshot of the branch restrictions of "main" (C7, read by a vision model or by the auditor)

Settings to use (step 1 and step 4 of the app):
- Platform presets: identity "Microsoft Entra ID", change "Code repository – Bitbucket / GitHub ..."
- C1 authorised approvers: ${MANAGERS.join(', ')}
- C7 is not selected by default – tick it in step 1.
`);
console.log(`Written to ${out}: ${deviations.length} deviations, ${planted.length} planted REVIEW records.`);

// ---------- screenshot (needs Edge or Chrome; skipped if none is found) ----------
const SHOT_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;font:14px 'Segoe UI',Arial,sans-serif;background:#f4f5f7;color:#172b4d}
.chrome{background:#dee1e6;padding:8px 12px;display:flex;gap:10px;align-items:center}.url{background:#fff;border-radius:14px;padding:5px 14px;flex:1;color:#333}
.top{background:#0747a6;color:#fff;padding:12px 20px;font-weight:600}.wrap{display:flex}.side{width:220px;background:#fff;height:610px;padding:16px;border-right:1px solid #dfe1e6}
.side div{padding:6px 0;color:#42526e}.side .on{color:#0052cc;font-weight:600}.main{padding:22px 30px;flex:1}h1{font-size:22px;margin:0 0 4px}.sub{color:#5e6c84;margin-bottom:18px}
.card{background:#fff;border:1px solid #dfe1e6;border-radius:4px;padding:18px 22px;width:760px}.br{font-weight:600;font-size:16px;margin-bottom:12px}
.row{display:flex;justify-content:space-between;padding:9px 0;border-top:1px solid #f0f1f3}.val{font-weight:600}.on2{color:#00875a}.warn{color:#de350b}
.task{position:fixed;bottom:0;left:0;right:0;background:#1f1f1f;color:#fff;padding:6px 14px;text-align:right;font-size:13px}
</style></head><body><div class="chrome"><span>●  ●  ●</span><span class="url">https://bitbucket.org/demopay/payments-portal/admin/branch-restrictions</span></div>
<div class="top">Bitbucket · demopay / payments-portal</div><div class="wrap"><div class="side"><div>Repository details</div><div>Access keys</div><div class="on">Branch restrictions</div><div>Merge strategies</div><div>Webhooks</div></div>
<div class="main"><h1>Branch restrictions</h1><div class="sub">Repository settings – payments-portal (production code)</div>
<div class="card"><div class="br">Branch: main</div>
<div class="row"><span>Prevent changes without a pull request</span><span class="val on2">Enabled</span></div>
<div class="row"><span>Minimum number of approvals</span><span class="val">2</span></div>
<div class="row"><span>Prevent deletion</span><span class="val on2">Enabled</span></div>
<div class="row"><span>Prevent rewriting history</span><span class="val on2">Enabled</span></div>
<div class="row"><span>Allow administrators to bypass</span><span class="val warn">Enabled</span></div>
<div class="row"><span>Last changed</span><span class="val">2025-02-11 by ${ADMIN.upn}</span></div></div>
<p class="sub" style="margin-top:16px">Screenshot taken during the ITGC walkthrough, observed by the auditor.</p></div></div>
<div class="task">DEMOPAY-LT042 · 15.12.2025 10:32</div></body></html>`;
(async () => {
  const { spawn } = require('child_process'), os = require('os');
  const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(b => fs.existsSync(b));
  if (!exe) { console.log('No Edge / Chrome found – screenshot not rendered.'); return; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'itgc-shot-')), PORT = 9344;
  const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=' + tmp, '--no-first-run', '--hide-scrollbars', 'about:blank']);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    let list; for (let k = 0; k < 50 && !list; k++) { try { list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); } catch { await sleep(200); } }
    const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
    let id = 0; const pend = {}; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) pend[d.id](d.result); };
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'data:text/html;base64,' + Buffer.from(SHOT_HTML).toString('base64') }); await sleep(1200);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(out, 'Bitbucket_branch_restrictions_main.png'), Buffer.from(r.data, 'base64'));
    console.log('Screenshot rendered: Bitbucket_branch_restrictions_main.png'); ws.close();
  } finally { proc.kill(); await sleep(400); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { } }
})();
