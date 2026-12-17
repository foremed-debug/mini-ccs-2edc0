# CCS-eCTD Framework

Contamination Control Strategy (CCS) auditing and e-documenting dashboard (React + Vite + Tailwind 3).

```bash
npm install
CCS_PASSWORD='at least 12 chars' npm run user:add -- "My Site" me@example.com "My Name" admin
npm run dev     # local app + API; sign in with the user above and set up two-factor
npm test        # unit and API tests
npm run build   # production build in dist/
```

Locally the API stores data in an embedded Postgres (PGlite) under `.data/`. Set `DATABASE_URL` to use a real Postgres such as Neon; the schema is applied on start. On Vercel, `api/index.ts` serves `/api/*` and needs `DATABASE_URL`.

Roles: `viewer` (read), `editor` (enter data), `approver` and `admin` (also sign records).

## Units

| Main page area | Unit | Status | Main references |
| --- | --- | --- | --- |
| Governance | Governance (oversight, review, escalation) | New module | Annex 1 §2.3–2.7, §3.1–3.2; EU GMP Ch. 1 §1.6; ICH Q10 |
| Monitoring of Controls | Personnel Monitoring | Built in REV16 (EM tab) | Annex 1 §9 |
| | In-process Monitoring | New module | Annex 1 §5.2, §8.18, §8.22–8.24, §8.30–8.32, §8.86–8.87, §8.93 |
| | Material Monitoring | New module | Annex 1 §2.5 (v)–(vii), §8.1, §8.46, §8.48; EU GMP Ch. 5 |
| | Environmental Monitoring | Built in REV16 | Annex 1 §9 |
| | Utility Monitoring: HVAC Telemetry | Built in REV16 | Annex 1 §4.14–4.16 |
| | Utility Monitoring: Water Systems (PW/WFI) | New module | Annex 1 §6.1–6.15; Ph. Eur. 0169 |
| | Utility Monitoring: Pure Steam & Process Gases | New module | Annex 1 §6.4, §6.16–6.20; EN 285 |
| | Pest Controls | New module | EU GMP Ch. 3 §3.4 |
| Validation of Controls | HVAC PID, CAPA, change control, trending, SPC, reports | Built in REV16 | Annex 1, Annex 15 |
| | Facility / Utility / Equipment Qualification | Built in REV16 | Annex 1 §4.23–4.32, §5.6; Annex 15 |
| | Personnel Qualification & Requalification | New module | Annex 1 §7.2–7.6, §7.15–7.16, Table 6 |
| | Process Qualification & Lifecycle (APS) | New module | Annex 1 §9.32–9.49; Annex 15 |
| | Analytical Method Qualification & Lifecycle | New module | ICH Q2(R2), ICH Q14; EU GMP Ch. 6 |
| Contamination Controls | Personnel Training, Hygiene & Gowning | New module | Annex 1 §7.3, §7.7–7.18 |
| | Process Design (FMEA) | New module | Annex 1 §2.5, §4.3, §8.79–8.80; ICH Q9(R1) |
| | Vendor, Material, Consumable, Containers | New module | Annex 1 §2.5 (vi)–(viii), §8.48; EU GMP Ch. 5, Ch. 7 |
| | Equipment Design, Cleaning, Sanitization | New module | Annex 1 §4.21–4.22, §5.1–5.8 |
| | Facility & Utility Design, Cleaning, Sanitization | New module | Annex 1 §4.5–4.16, §4.32–4.36 |
| Foundation Elements | Quality culture, QRM, scientific knowledge | Built in REV16 | ICH Q9, Q10 |
| CCS audit, document and eCTD | Status: gap heatmap by Annex 1 §2.5 element, open and past-due findings and CAPAs | New | Annex 1 §2.5, §2.6 |
| | Audits: score each of the 16 elements 0–3 with evidence; scored on the server; approved by e-signature | New | Annex 1 §2.5 (i)–(xvi) |
| | Findings and CAPAs: severity, owner, due date; opens a CAPA in the Validation of Controls CAPA list | New | Annex 1 §2.5 (xv); ICH Q10 §3.2.2 |
| | CCS document: versioned, one section per element with live evidence status; PDF; approved by e-signature, older approved versions show as superseded | New | Annex 1 §2.3–2.6; 21 CFR 11.50 |
| | eCTD export: Module 3 leaves for 3.2.P.3.5 and 3.2.A.1 with the index.xml backbone and MD5 checksums | New | ICH eCTD v3.2.2 |

## Completion on the main page

Every tile shows the share of its CCS requirements marked met: Compliant counts 1, Partial 0.5, Gap and not yet assessed 0, and N/A is left out. Each area's overall figure is the average of its tiles; Utility Monitoring is the average of HVAC, water and steam/gases. Nothing is fixed in the code: a new site starts at 0% (`src/ccs/summary.ts`, served by `GET /api/summary`).

The 14 new modules have their checklists on the Requirements tab. The REV16 pages (Environmental and Personnel Monitoring, HVAC Telemetry, Facility/Utility/Equipment Qualification, and the three Foundation Elements) now have a collapsible "CCS requirements" checklist at the top of the page (`src/modules/assessments.ts`), saved and audited the same way. Check the clause numbers in those new checklists against your copy of the guidelines.

Each new module (`src/modules/registry.ts`) has six tabs: overview, a requirements checklist (status, evidence, owner), a records log with alert/action flagging, e-signatures and CSV export, a trend chart against limits, the audit trail, and its references. Data is saved on the server, separated per tenant by Postgres row-level security.

## Part 11 / Annex 11 controls

- **Audit trail:** database triggers write every insert, change and signature to `audit_log` with user, server time, old and new values and the reason. Changing saved data requires a reason. The table rejects updates and deletes, and each entry holds a SHA-256 hash of the previous one; "Verify integrity" recomputes the chain.
- **E-signatures:** approvers sign records with their password each time, choosing the meaning (Approved, Reviewed, Verified). Name, time and meaning are shown with the record. The signature stores a hash of the record, so a later change shows as "record changed after signing". Nobody can sign a record they entered. Approved records are locked.
- **Access:** two-factor sign-in with an authenticator app (TOTP) for every user; passwords hashed with scrypt; 5 failed attempts (sign-in, code or signing) lock the account for 15 minutes; sessions end after 30 minutes idle; passwords expire after 90 days and temporary passwords must be changed at first sign-in.
- **User management:** admins add users, change roles, deactivate, unlock, and reset passwords or two-factor from the Users screen. Each change needs a reason and is in the audit trail (secrets are never logged).
- **Original pages:** HVAC readings (manual entry and CSV import), equipment qualification, change control and CAPA are saved on the server; edits and removals ask for a reason, nothing is deleted (removed items are retired), and each page has an audit trail button. Trending and SPC use the saved HVAC readings.
- **Environmental Monitoring and Foundation Elements:** an "Enter data" panel on each page records particle, viable air, surface and personnel samples, training records, QRM risks and KPI/score measurements. Statuses (Alert/Action, TEI, RPN) are recalculated on the server (`src/entry/compute.ts`), so a browser cannot store its own verdict. Each list has its own audit trail; corrections are made by removing an entry with a reason and entering it again.

**Before GMP use:** the alert and action limits are defaults. Some come from the cited text (for example Annex 1 Table 6 glove prints, the 10 Pa cascade); the rest are placeholders. Replace them with your site's validated limits. Still missing before a Part 11 / Annex 11 claim: anchoring the audit hash outside the database, encrypting authenticator secrets at rest, and your own computer system validation.

EM classification keeps REV16's rule: above the Annex 1 limit is Alert, above 1.2× (particles) or 1.5× (microbial) is Action. Annex 1 treats the table values as action limits, so review this rule against your site's EM programme before use.

**eCTD export:** the zip holds one sequence folder with the Module 3 leaves and `index.xml`. Regional Module 1, the `util/` DTD and stylesheet folders, PDF bookmarks and the agency's technical validation come from your publishing tool. The PDFs are generated as plain text (Helvetica, Latin-1), so characters outside Latin-1 are replaced.

`legacy/` holds the partial Vue 3 port, kept for reference.
