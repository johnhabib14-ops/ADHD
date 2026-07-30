# Attentis

Offline research instrument for sustained attention and response control. Built by Habib Labs.

Protocol code: **DCAIT-1** (Dual-Condition Attention and Inhibition Task) — stamped on exports and validation manifests as `assessment_version`.

- **Primary domain:** sustained attention  
- **Secondary:** response inhibition  
- **Stack:** Tauri 2 · React · TypeScript · Rust · SQLite  
- **No ADHD diagnosis, probabilities, T-scores, or clinical cutoffs in v0.1**

## Workspace

| Path | Role |
|------|------|
| [`packages/dcait-core`](packages/dcait-core) | Trial generation, scoring, validity, export (pure TS) |
| [`apps/desktop`](apps/desktop) | Tauri + React administration UI |
| [`docs/specs`](docs/specs) | Locked assessment specification |

## Setup

```bash
corepack enable
pnpm install
pnpm --filter @dcait/core build
pnpm --filter @dcait/core test
```

### Desktop (browser-mode UI)

```bash
pnpm --filter @dcait/desktop dev
```

Browser mode uses an in-memory persistence fallback when Tauri APIs are unavailable.

### Desktop (Tauri)

Requires Rust toolchain. From `apps/desktop`:

```bash
pnpm tauri dev
```

## Validation Gate

```bash
pnpm --filter @dcait/core test
pnpm --filter @dcait/core validate:generator
```

Validation UI (dev only):

```bash
VITE_DCAIT_VALIDATION=true pnpm --filter @dcait/desktop tauri dev
# camera marker additionally:
VITE_DCAIT_VALIDATION=true VITE_DCAIT_CAMERA_MARKER=true pnpm --filter @dcait/desktop tauri dev
```

See [`docs/validation/`](docs/validation/) and [`docs/acceptance-v0.1.md`](docs/acceptance-v0.1.md).

Automated tests are **not** psychometric validation.
