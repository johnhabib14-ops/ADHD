# Timing Validation Checklist (v0.1)

Run on target laptop(s) before pilot data collection.

1. Estimate refresh rate in device check; record Hz.  
2. Complete one full administration with developer timing overlay or export.  
3. Confirm mean `|onset_timing_error|` is small relative to frame period.  
4. Confirm &lt; 5% of trials have severe onset errors (&gt; 50 ms).  
5. Confirm stimulus visible ~200 ms (frame count ≈ refreshRate × 0.2).  
6. Confirm Space responses ignore key-repeat.  
7. Confirm focus loss and fullscreen exit are logged.  
8. Abort mid-block, relaunch, confirm recovery from last completed block.  
9. Re-run same seed offline; confirm identical planned sequence.  
10. Export CSV/JSON; spot-check trial counts (400 scored + practice).  
