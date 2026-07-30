# Pilot Readiness Checklist (after Validation Gate)

Automated software tests do **not** equal psychometric validation.

Only after CI green **and** manual items pass:

- [ ] Timing engineering targets met on class laptop (≥95% within 1 frame; ≥99% within 2 frames — software timestamps)
- [ ] Camera 240 fps sample reviewed (`docs/validation/camera-240fps-procedure.md`)
- [ ] Generator ×1000 report passed (`docs/validation/reports/generator-1000.json`)
- [ ] Golden scoring fixtures green
- [ ] Export reconciliation green on a real Tauri export
- [ ] Interrupt/recovery matrix passed in Manual acceptance dashboard
- [ ] Usability debriefs (5–8 people) acceptable
- [ ] Manual acceptance overall status Passed (administrator-entered; not auto-claimed)
- [ ] Scoring model freeze signed; set `RELEASE_LOCKED=true` before class data collection
- [ ] Then plan **v0.2 Pilot Readiness** (consent, demographics, batch tools) — not new cognitive modules
