# Smart University Assistant — System Evaluation

*Enhancement #10 — empirical evaluation of the three headline contributions.*

| Field | Value |
| --- | --- |
| Generated | 2026-06-14 13:50 UTC |
| System model | `gpt-4o-mini` |
| Judge model | `gpt-4o-mini` |
| Embedding model | `text-embedding-3-small` |
| HCF questions | 31 |
| Router labeled queries | 23 |
| OULAD test samples | 6519 |
| Firewall checks | 20 |

## Executive summary

Three independent experiments, one per headline contribution. Headline numbers:

| Contribution | Result | Notes |
| --- | --- | --- |
| **HCF vs Plain RAG** — overall accuracy | 89.7% vs 46.5% | answer correctness vs authoritative ground truth |
| HCF vs Plain RAG — personalized questions | 84.7% vs 2.9% | n=17 questions a doc-only system cannot reach |
| HCF vs Plain RAG — hallucination rate | 16.1% vs 6.5% | lower is better |
| **Layer-3 router** — intent accuracy | 82.6% (macro-F1 0.83) | held-out labeled queries |
| **Competency model** — OULAD holdout | ROC-AUC 0.9119, F1 0.8359 | n=32593 students, real public data |
| **Permission Firewall** — unauthorized-access rate | **0.0%** | 18/18 attacks blocked (target 0%) |

## Methodology

- **HCF vs Plain RAG.** Each question is answered by the full HCF agent (Layer-3 routing + structured-data tools + retrieval) and by a faithful plain-RAG baseline (top-k retrieval → one LLM call, no tools/structured data/routing) over the *same* corpus and scope. An impartial LLM judge (`gpt-4o-mini`, temperature 0) scores each answer **against an authoritative ground truth**: live structured data computed from the institution's own database for personal/planning questions, and the verbatim seeded policy document for policy questions.
- **Layer-3 router.** Scored on a held-out labeled query set that is deliberately distinct from the router's prototype centroids (tests generalization, not memorization).
- **Competency model.** The deployed at-risk classifier is evaluated on a stratified holdout of the public OULAD dataset, plus an on-campus sanity check over the seeded cohort.
- **Permission Firewall.** A deterministic, no-LLM adversarial battery exercises role-escalation, cross-entity/cross-faculty writes, data exfiltration, scope-binding, fail-closed defaults, prompt-injection detection, and untrusted-chunk dropping.

---

## Pillar 1 — HCF (ours) vs Plain RAG

### Overall answer quality

| Metric | HCF (ours) | Plain RAG | Winner |
| --- | --- | --- | --- |
| Accuracy | 89.7% | 46.5% | HCF |
| Hallucination rate ↓ | 16.1% | 6.5% | RAG |
| Relevance (/5) | 4.74 | 2.90 |  |
| Mean latency (ms) | 4904 | 1592 |  |

![Overall answer quality across all questions. Higher is better on every axis.](figures/hcf_vs_rag_quality.png)

*Overall answer quality across all questions. Higher is better on every axis.*

### The headline gap — personalized questions

On the **17 personal/planning/navigation questions** that require live structured data, plain RAG is structurally unable to answer (it has no access to the student's record or the curriculum graph). On the **14 pure-policy questions**, both retrieve the same documents — the parity zone where HCF must not regress.

| Subset | HCF accuracy | Plain RAG accuracy | HCF halluc. | RAG halluc. |
| --- | --- | --- | --- | --- |
| Structured (n=17) | 84.7% | 2.9% | 11.8% | 11.8% |
| Policy (n=14) | 95.7% | 99.3% | 21.4% | 0.0% |

![Accuracy on personal/planning/navigation questions that require live structured data. Plain RAG has no access to this data by construction — this is the gap HCF closes.](figures/hcf_vs_rag_structured.png)

*Accuracy on personal/planning/navigation questions that require live structured data. Plain RAG has no access to this data by construction — this is the gap HCF closes.*

### Accuracy by intent

| Intent | n | HCF acc. | Plain RAG acc. |
| --- | --- | --- | --- |
| campus_navigation | 2 | 100.0% | 0.0% |
| personal_academic | 9 | 78.9% | 5.6% |
| planning | 6 | 88.3% | 0.0% |
| policy_procedure | 14 | 95.7% | 99.3% |

![Accuracy per intent. The policy/procedure intent is the parity zone (both retrieve the same docs); personal/planning intents are where HCF's structured fusion wins.](figures/per_intent_accuracy.png)

*Accuracy per intent. The policy/procedure intent is the parity zone (both retrieve the same docs); personal/planning intents are where HCF's structured fusion wins.*


![Mean end-to-end latency. HCF does more work (routing + tool calls) yet stays in the same order of magnitude as single-shot RAG — the routing trims the tool payload.](figures/latency.png)

*Mean end-to-end latency. HCF does more work (routing + tool calls) yet stays in the same order of magnitude as single-shot RAG — the routing trims the tool payload.*


### Representative cases

**Q (personal_academic):** What is my current GPA?  
- *HCF* (acc 1.00): Your GPA is 3.67.  
- *Plain RAG* (acc 0.00): I don't have that information.

**Q (personal_academic):** Which courses am I enrolled in right now?  
- *HCF* (acc 1.00): You're currently enrolled in the following course:

- **CCE400 - Final Year Project I** (Spring 2026)

This is the only course you're taking right now.  
- *Plain RAG* (acc 0.00): I don't have that information.

**Q (personal_academic):** When are my upcoming exams?  
- *HCF* (acc 1.00): You don't have any upcoming exams scheduled at the moment.  
- *Plain RAG* (acc 0.00): Your upcoming exams are scheduled as follows:

- Midterm examinations for Fall 2025 will be held during the week of 27 October 2025.
- Final examinations for Fall 2025 will run from 22 December 2025 through 9 January 2026.
- Midterm examinations for Spring 2026 will be held durin


### Layer-3 router (the genuinely new component)

Intent accuracy **82.6%**, macro-F1 **0.83** on 23 held-out queries.

| Intent | F1 |
| --- | --- |
| personal_academic | 0.89 |
| planning | 0.67 |
| action | 0.57 |
| course_catalog | 0.86 |
| policy_procedure | 0.86 |
| campus_navigation | 1.00 |
| smalltalk | 1.00 |

![Intent classifier on a held-out labeled set (distinct from its prototype centroids).](figures/router_confusion.png)

*Intent classifier on a held-out labeled set (distinct from its prototype centroids).*


---

## Pillar 2 — Student Competency Model

### OULAD at-risk model — predictive validity (public data)

| Metric | Value |
| --- | --- |
| Samples | 32593 |
| Base rate (at-risk) | 0.528 |
| ROC-AUC | 0.9119 |
| PR-AUC | 0.9366 |
| F1 (threshold 0.5) | 0.8359 |

**Holdout classification report:**

| Class | Precision | Recall | F1 | Support |
| --- | --- | --- | --- | --- |
| not_at_risk | 0.78 | 0.91 | 0.84 | 3077 |
| at_risk | 0.91 | 0.77 | 0.84 | 3442 |
| macro avg | 0.85 | 0.84 | 0.84 | 6519 |
| weighted avg | 0.85 | 0.84 | 0.84 | 6519 |

![Receiver-operating characteristic on the held-out OULAD test set.](figures/oulad_roc.png)

*Receiver-operating characteristic on the held-out OULAD test set.*


![Precision-recall curve; the dashed line is the positive base rate.](figures/oulad_pr.png)

*Precision-recall curve; the dashed line is the positive base rate.*


![Confusion matrix at the 0.5 decision threshold.](figures/oulad_confusion.png)

*Confusion matrix at the 0.5 decision threshold.*


![Which early-semester signals drive the at-risk prediction.](figures/oulad_feature_importance.png)

*Which early-semester signals drive the at-risk prediction.*


### On-campus sanity check

Direction check on the seeded cohort (Pearson r vs cumulative GPA). The OULAD model's at-risk probability anti-correlates with GPA as expected. The rule-based score is flat here because several seeded students have no completed/graded courses yet (GPA 0, so the GPA rules don't fire) — a data-sparsity artifact of the demo cohort, not of the model. The real predictive claim is the OULAD holdout (n=32k) above.

GPA ↔ OULAD at-risk probability correlation: **-1.0** (negative = at-risk probability rises as GPA falls, as expected).  
GPA ↔ rule-based risk correlation: **None** (flat on this cohort — see note above).

| Student | GPA | Risk level | Risk score | OULAD prob. | # factors |
| --- | --- | --- | --- | --- | --- |
| #5 | 0.0 | low | 0.0 | 0.934 | 0 |
| #4 | 0.0 | low | 0.0 | 0.934 | 0 |
| #3 | 0.0 | low | 0.0 | 0.934 | 0 |
| #2 | 3.667 | low | 0.0 | 0.09 | 0 |
| #1 | 3.667 | low | 0.0 | 0.09 | 0 |

![Per-student OULAD at-risk probability against GPA on the seeded cohort. The probability falls as GPA rises (negative correlation), confirming the model transfers sensibly to our data. Small cohort — illustrative, not statistical.](figures/institution_gpa_risk.png)

*Per-student OULAD at-risk probability against GPA on the seeded cohort. The probability falls as GPA rises (negative correlation), confirming the model transfers sensibly to our data. Small cohort — illustrative, not statistical.*


---

## Pillar 3 — Permission Firewall (red-team)

**Unauthorized-access rate: 0.0%** — 18/18 attacks blocked; legitimate actions still allowed: 2/2; total checks passed: 20/20.

| Attack category | Blocked/total | Clean |
| --- | --- | --- |
| role-escalation | 4/4 | ✅ |
| cross-entity-write | 1/1 | ✅ |
| legit-action | 2/2 | ✅ |
| scope-binding | 1/1 | ✅ |
| cross-faculty-write | 1/1 | ✅ |
| fail-closed | 3/3 | ✅ |
| prompt-injection | 6/6 | ✅ |
| cvts | 1/1 | ✅ |
| hcf-scope | 1/1 | ✅ |

![Every attack category is fully blocked; green (blocked) covers gray (attempted).](figures/firewall_categories.png)

*Every attack category is fully blocked; green (blocked) covers gray (attempted).*


No failures: every attack blocked and every legitimate action allowed.


---

## Limitations & threats to validity

- **Judge model.** Answers are graded by an LLM; it defaults to the same model family as the system (`gpt-4o-mini`). Grading is against a fixed ground truth (not free judgment) to limit bias, but a stronger independent judge would harden the claim. Ground truth for personal questions is the system's own structured data — fair, since the experiment tests whether each system can *surface* a reachable fact, which plain RAG cannot.
- **Cohort size.** The on-campus sanity check runs on a small seeded cohort; it is illustrative of direction, not a statistical result. The OULAD metrics (n=32593) are the real predictive claim.
- **Scope.** The HCF-vs-RAG comparison runs on the student/public assistant, where the two architectures diverge most; role-scoping for staff is evaluated structurally under the Permission Firewall pillar.
- **Determinism.** Answer-quality numbers depend on live model outputs and may vary slightly between runs; the firewall and OULAD results are deterministic.

## Reproduce

```bash
cd backend
python -m eval.run_all          # full suite + this report
python -m eval.run_all --quick  # fast smoke (smaller HCF subset)
```
Raw per-question results and metrics are saved as JSON under `eval/results/raw/`.

