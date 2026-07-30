# Camera 240 fps Validation Procedure

Software timestamps alone cannot prove when pixels changed on the display.

## Build

Use a **validation** desktop build only:

```bash
VITE_DCAIT_VALIDATION=true VITE_DCAIT_CAMERA_MARKER=true pnpm --filter @dcait/desktop tauri dev
```

Do **not** enable `VITE_DCAIT_CAMERA_MARKER` in production/`tauri build` release profiles. CI asserts this.

## Recording

1. Mount a phone capable of **240 fps** (or highest available slow-motion).
2. Frame the laptop screen and the participant’s response finger in one shot.
3. Confirm the corner onset marker is visible when stimuli appear.
4. Record at least one practice block and one scored block.
5. Sample ≥20 trials: note video frame of marker onset and approximate keypress frame.

## Comparison

1. Export the session JSON archive.
2. For each sampled trial, compare `actual_onset_time` ordering and ISI spacing to video frame deltas (frame_ms ≈ 1000/240 ≈ 4.17 ms).
3. Flag systematic multi-frame lag between marker appearance and logged onset, skipped paints, or response assignment to the wrong trial.

## Interpretation

This check can reveal major display delays or event-assignment errors. It is **not** laboratory-grade photodiode validation.

Keep the camera marker out of participant research builds.
