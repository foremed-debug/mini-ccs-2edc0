# Try the dashboard on your Windows PC

This runs the app and its database on your own computer. Nothing is sent anywhere, and the demo data stays in the `.data` folder.

## 1. One-time setup

1. Install **Node.js 22 LTS or newer** from https://nodejs.org (Windows Installer, accept the defaults).
2. Install **Git for Windows** from https://git-scm.com/download/win (accept the defaults).
3. On your phone, install an authenticator app (Microsoft Authenticator, Google Authenticator or similar). Sign-in needs a 6-digit code from it.

## 2. Get the code and start the app

Open **PowerShell** (Start menu, type "PowerShell") and paste these lines one at a time:

```powershell
cd "C:\Claude projects"
git clone https://github.com/foremed-debug/mini-ccs-2edc0.git
cd mini-ccs-2edc0
git checkout claude/project-thread-qrxf5h
npm install
npm run demo:seed
npm run dev
```

Then open http://localhost:5173 in your browser. Leave the PowerShell window open while you test; press `Ctrl+C` in it to stop the app.

**Already cloned an earlier version?** Stop the app with `Ctrl+C`, then run:

```powershell
cd "C:\Claude projects\mini-ccs-2edc0"
git fetch
git checkout claude/project-thread-qrxf5h
git pull
npm install
npm run dev
```

Your demo users and any data you entered are kept. The new checklists start at 0%.

Next time, only run:

```powershell
cd "C:\Claude projects\mini-ccs-2edc0"
npm run dev
```

To start again with an empty database, stop the app, delete the `.data` folder, and run `npm run demo:seed` again.

## 3. Demo users

All four use the password **Demo-Password-2026** (site "Demo Site"). These are for local testing only.

| Email | Role | Can do |
| --- | --- | --- |
| admin@demo.test | admin | everything, plus the Users screen |
| approver@demo.test | approver | enter data and sign records |
| editor@demo.test | editor | enter data, cannot sign |
| viewer@demo.test | viewer | read only |

The first time each user signs in, the app shows a QR code. Scan it with the authenticator app and type the 6-digit code. Each user gets its own entry in the app.

## If sign-in says "Wrong email, password or code"

Reset the demo users. This keeps any data you entered.

1. In the PowerShell window running the app, press `Ctrl+C` to stop it. The reset must not run while the app is running.
2. Run:
   ```powershell
   cd "C:\Claude projects\mini-ccs-2edc0"
   git pull
   npm run demo:seed
   ```
   It should print `Reset editor@demo.test …` (or `Added …`) for each user.
3. On your phone, delete any old **CCS-eCTD** entries from the authenticator app.
4. Run `npm run dev`, open http://localhost:5173 and sign in as editor@demo.test with **Demo-Password-2026**. You should now see the QR code. Scan it and type the 6-digit code.

What the screens tell you:
- **The error appears straight after the password, with no code box:** the app can't find the user or the password. Check that `npm run demo:seed` and `npm run dev` print the same `Database:` folder. If they differ, you ran them in different folders.
- **You see the QR code or a code box:** the password is right. If the code is then refused, set your phone's date and time to automatic and use the newest code.
- **"Account locked…":** 5 wrong tries. Reset as above, or wait 15 minutes.

## 4. What to try

**Sign-in and two-factor**
- [ ] Sign in as editor@demo.test, scan the QR code, type the code. You land on the dashboard.
- [ ] Sign out and in again: this time it asks only for the 6-digit code after the password.
- [ ] Type a wrong password 5 times for viewer@demo.test: the account locks for 15 minutes.

**New modules (for example Water Systems under Utility Monitoring)**
- [ ] As the editor, open Water Systems, go to the records tab and add a record with a value above the limit. It is flagged Alert or Action.
- [ ] Fill in a line on the Requirements tab (status, evidence, owner) and save.
- [ ] Change something you saved: it asks for a reason.
- [ ] Look at the Trend tab: your value is plotted against the alert and action limits.

**E-signatures**
- [ ] As the editor, notice there is no Sign button (editors cannot sign).
- [ ] Sign out, sign in as approver@demo.test, open the same record and press Sign. Choose a meaning (Approved, Reviewed, Verified) and enter the password again.
- [ ] The record shows the approver's name, time and meaning, and is locked.
- [ ] As the approver, add your own record and try to sign it: the app refuses (no self-signing).

**Audit trail**
- [ ] Open the Audit trail tab of the module: every entry, change and signature is listed with who, when, old and new value and the reason.
- [ ] Press Verify integrity: the hash chain checks out.

**Original pages, now saved on the server**
- [ ] Environmental Monitoring: press Enter data and record a particle count, a viable sample or a personnel sample. The Alert/Action status is set by the server.
- [ ] Foundation Elements: enter a training record or a QRM risk (RPN is calculated).
- [ ] HVAC Telemetry: add a reading; it appears in trending and SPC. Equipment qualification, change control and CAPA pages also save and have an audit trail button.

**Main page completion**
- [ ] On a fresh database every tile shows 0%.
- [ ] Open HVAC Telemetry, expand "HVAC Telemetry: CCS requirements" at the top, set two lines to Compliant and save. Back on the main page the Utility Monitoring tile and the Monitoring of Controls overall have gone up.
- [ ] Change a saved line: it asks for a reason, and "Checklist audit trail" lists the change.

**CCS audit, document and eCTD (the card under the page title)**
- [ ] Audits: as the editor, add an audit and score some elements 0–3. The score and the weak elements are worked out on save. As the approver, sign it Approved: it is locked.
- [ ] Findings & CAPAs: add a Critical finding with "Open a corrective action" ticked. The CAPA appears on Validation of Controls, CAPAs tab, and the Status tab counts the open finding.
- [ ] CCS document: start version 1, write text for a few elements, fill in product, dosage form and manufacturer, save, and download the PDF (marked Draft).
- [ ] As the approver, sign version 1 Approved. The PDF now shows the signature. Start version 2: version 1 shows as Superseded once version 2 is approved.
- [ ] eCTD export: download the package for the current approved version and open the zip: `index.xml`, `index-md5.txt` and two PDFs under `m3/`.

**User management (admin@demo.test)**
- [ ] Open Users, add a user with a temporary password (a reason is required). Sign in as that user: it must change the password first, then set up two-factor.
- [ ] Change a role, deactivate or unlock a user, and look at the User audit trail.

## Known gaps

- Alert and action limits are defaults, not your site's validated limits.
- The eCTD package covers Module 3 only; your publishing tool adds Module 1 and validates it.
- Qualification trend and schedule charts are still empty.
