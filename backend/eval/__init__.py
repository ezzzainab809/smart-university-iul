"""Evaluation suite (Enhancement #10 — the research/evaluation layer).

This package is *not* part of the running application. It is an offline
experiment harness, run on demand, that measures each of the three headline
contributions against a baseline and writes a single defensible report
(``eval/results/EVALUATION_RESULTS.md``) with tables and figures.

    python -m eval.run_all            # run all three pillars + build the report
    python -m eval.run_all --quick    # smaller HCF question subset (fast smoke)

Pillars:
    pillar_hcf        HCF (ours) vs plain RAG answer quality + Layer-3 router accuracy
    pillar_competency Student Competency Model — OULAD holdout metrics + on-campus sanity
    pillar_firewall   Permission Firewall red-team battery (target 0% unauthorized)
"""
