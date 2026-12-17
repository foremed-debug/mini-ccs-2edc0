# CCS-eCTD Framework

Contamination Control Strategy (CCS) auditing and e-documenting dashboard (React + Vite + Tailwind 3).

```bash
npm install
npm run dev     # local app
npm test        # unit tests
npm run build   # production build in dist/
```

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

Each new module (`src/modules/registry.ts`) has five tabs: overview, a requirements checklist (status, evidence, owner), a records log with alert/action flagging and CSV export, a trend chart against limits, and its references. Data is kept in the browser's localStorage for now.

**Before GMP use:** the alert and action limits are defaults. Some come from the cited text (for example Annex 1 Table 6 glove prints, the 10 Pa cascade); the rest are placeholders. Replace them with your site's validated limits. This prototype has no audit trail or e-signatures yet, so it is not Part 11 / Annex 11 compliant.

`legacy/` holds the partial Vue 3 port, kept for reference.
