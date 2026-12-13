# Evaluation Results

## Prompt v2 / G6 analysis pipeline

- Evaluated at: 2026-12-13T05:16:02.900Z
- Golden-set version: 1
- Cases attempted: 8
- Cases completed: 8
- Cases failed: 0
- Bucket-match rate: 90%
- Missing recall: 90.91%
- Ungrounded-quote rate before repair: 0% (0/49)
- Ungrounded-quote rate after repair/degradation: 0% (0/49)

The before-repair rate measures invalid source quotes returned by the model across all analysis attempts. The after-repair/degradation rate measures the final items returned by analyze(). A final rate of 0% means every remaining displayed source quote passed exact source verification; rejected quotes are degraded to missing instead of being shown as unclear.
