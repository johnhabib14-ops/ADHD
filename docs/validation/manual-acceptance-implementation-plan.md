# DCAIT-1 v0.1 Manual Acceptance Support — Implementation Plan

## Objective

Administrative and documentation support for real-device Manual Acceptance and Usability Pilot. Not psychometric validation. Not class data collection yet.

## Scope

**In:** freeze identity, expanded acceptance runner, post-run integrity summary, camera/usability/issue forms, acceptance dashboard, version-change detection, report artifacts.

**Out:** new assessment modules, norms/diagnosis, branding, claiming manual tests completed without administrator entries.

## Milestones

1. Git freeze commit + tag `dcait-v0.1-validation` + frozen manifest
2. Build identity + admin-only validation banner
3. Hardware acceptance matrix runner
4. Post-run integrity summary (hard fail on mismatch)
5. Camera / usability / issue forms + SQLite
6. Manual acceptance dashboard + Passed gate + JSON/MD reports
7. Automated tests; run full suite honestly

## Pass gate (software)

`Passed` only when: all required categories have real admin entries, no open high/critical issues, camera logs present, usability N≥5, build not dirty, versions match frozen manifest.
