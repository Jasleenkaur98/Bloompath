# BloomPath – Pregnancy Care (MVP)

Clinic web app that follows a patient from trying to conceive through pregnancy, birth and postpartum.
Demo build: fictional patients, data stored in the browser (localStorage).

## Portals (demo)
Separate logins at `#/login/patient`, `#/login/staff` and `#/login/admin`. Fictional demo accounts are listed on each login screen.
Admins can register patients or import them from `.xlsx`/`.csv` (contact and appointment details only).
**This is not security:** all checks and data live in the browser. Real use needs a secure backend.

## Run
    npm install
    npm run dev        # http://localhost:5173
    npm test           # unit tests (vitest)
    npm run build      # single self-contained dist/index.html

## Structure (one folder per build task)
- src/core        T0 data model, store, clinical maths & alert rules (clinical.ts), demo data
- src/ui          shared UI kit
- src/app         patient page shell (header, journey bar, tabs)
- src/features/home       T1 Today dashboard, patient list, patient form, overview
- src/features/conceive   T2 preconception, cycle/fertile window, fertility workup, IVF timeline
- src/features/pregnancy  T3 dating, screening schedule, visits, BP trend, weight gain
- src/features/risk       T4 alerts, risk assessment, complications + library (20 entries)
- src/features/birth      T5 birth plan/record, babies & APGAR, postpartum checks, 6–8 week review
- src/features/education  T5 week-by-week guide (weeks 4–42), stage guides

All thresholds and schedules are decision support and must be reviewed by a medical lead before real use.
