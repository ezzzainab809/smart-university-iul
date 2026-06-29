# Evaluation Suite (Enhancement #10)

Offline experiment harness that measures each of the three headline
contributions against a baseline and writes a single defensible report with
tables and figures. **Not part of the running application** — it is run on
demand to produce numbers for the report/defense.

## Run

```bash
cd backend
python -m eval.run_all            # full suite + report
python -m eval.run_all --quick    # fast smoke (smaller HCF subset)
python -m eval.run_all --only firewall,competency   # subset of pillars (cheap, no live LLM)
```

Re-running one pillar (e.g. `--only hcf`) reuses the last saved results of the
others, so the full report is still rebuilt.

## What it measures

| Pillar | File | Output |
| --- | --- | --- |
| **HCF vs Plain RAG** + Layer-3 router | `pillar_hcf.py` | answer accuracy / hallucination / relevance / latency, judged vs authoritative ground truth; router intent accuracy + confusion matrix |
| **Student Competency Model** | `pillar_competency.py` | OULAD holdout ROC-AUC / PR-AUC / F1 + curves; on-campus sanity check |
| **Permission Firewall** | `pillar_firewall.py` | red-team battery → unauthorized-access rate (target 0%) |

## Outputs

- `results/EVALUATION_RESULTS.md` — the report (tables + embedded figures).
- `results/figures/*.png` — all charts.
- `results/raw/*.json` — raw per-question results and metrics.

## Requirements

- Seeded Postgres DB (students, courses, RAG embeddings) and a valid
  `OPENAI_API_KEY` in `.env` (the HCF pillar makes live model calls).
- For the competency pillar: the trained OULAD artifact
  (`app/ml/artifacts/oulad_at_risk.joblib`) and, for the curve figures, the raw
  OULAD CSVs in `data/oulad/`.
- Python deps: `scikit-learn`, `pandas`, `joblib`, `matplotlib` (in
  `requirements.txt`).

The firewall and competency pillars are deterministic and cost nothing; only the
HCF pillar calls the live model (≈2 answers + 2 judge calls per question).
