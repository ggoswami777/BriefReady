# Golden-set evaluation

The set in `eval/golden-set.json` contains 15 labeled client messages: 6
English, 6 Hinglish, and 3 adversarial. Run `pnpm eval` with a configured
`LLM_API_KEY` to evaluate the live extraction and repair flow.

Metrics are measured by the evaluation runner; no values are estimated.

| Metric                              | Measured result         |
| ----------------------------------- | ----------------------- |
| Ungrounded-quote rate before repair | Pending live evaluation |
| Ungrounded-quote rate after repair  | Pending live evaluation |
| Bucket match accuracy               | Pending live evaluation |
| Recall of MISSING items             | Pending live evaluation |

Record the run date, model/provider, completed/failed case counts, and the exact
runner output after a successful evaluation. A run with failed cases is
incomplete; do not present partial metrics as the full-set result.
