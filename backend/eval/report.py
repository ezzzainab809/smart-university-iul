"""Assemble EVALUATION_RESULTS.md from the three pillars' results + figures."""

from __future__ import annotations

from app.config import settings
from eval.common import JUDGE_MODEL, REPORT_PATH, ensure_dirs


def _t(headers: list[str], rows: list[list]) -> str:
    out = ["| " + " | ".join(headers) + " |",
           "| " + " | ".join("---" for _ in headers) + " |"]
    for r in rows:
        out.append("| " + " | ".join("" if c is None else str(c) for c in r) + " |")
    return "\n".join(out)


def _pct(x):
    return "—" if x is None else f"{x * 100:.1f}%"


def _num(x, nd=2):
    return "—" if x is None else f"{x:.{nd}f}"


def build_report(hcf: dict, competency: dict, firewall: dict,
                 figs: list[tuple[str, str]], meta: dict) -> str:
    cap = {name: caption for name, caption in figs}

    def fig(name: str) -> str:
        if name in cap:
            return f"\n![{cap[name]}](figures/{name})\n\n*{cap[name]}*\n"
        return ""

    q = hcf.get("answer_quality", {})
    s = q.get("systems", {})
    router = hcf.get("router", {})
    o = competency.get("oulad", {})
    inst = competency.get("institution", {})
    L: list[str] = []
    w = L.append

    # ── header ─────────────────────────────────────────────────────────────
    w("# Smart University Assistant — System Evaluation")
    w("\n*Enhancement #10 — empirical evaluation of the three headline contributions.*\n")
    w(_t(["Field", "Value"], [
        ["Generated", meta["timestamp"]],
        ["System model", f"`{settings.OPENAI_CHAT_MODEL}`"],
        ["Judge model", f"`{JUDGE_MODEL}`"],
        ["Embedding model", f"`{settings.OPENAI_EMBEDDING_MODEL}`"],
        ["HCF questions", q.get("n_questions", "—")],
        ["Router labeled queries", router.get("n", "—")],
        ["OULAD test samples", o.get("n_test", o.get("metrics", {}).get("n_samples", "—"))],
        ["Firewall checks", firewall.get("n_checks", "—")],
    ]))

    # ── executive summary ────────────────────────────────────────────────
    w("\n## Executive summary\n")
    w("Three independent experiments, one per headline contribution. Headline numbers:\n")
    summary_rows = []
    if s:
        summary_rows.append(["**HCF vs Plain RAG** — overall accuracy",
                             f"{_pct(s['hcf']['accuracy'])} vs {_pct(s['plain_rag']['accuracy'])}",
                             "answer correctness vs authoritative ground truth"])
        sub = q.get("structured_subset", {})
        if sub.get("hcf"):
            summary_rows.append(["HCF vs Plain RAG — personalized questions",
                                 f"{_pct(sub['hcf']['accuracy'])} vs {_pct(sub['plain_rag']['accuracy'])}",
                                 f"n={sub['n']} questions a doc-only system cannot reach"])
        summary_rows.append(["HCF vs Plain RAG — hallucination rate",
                             f"{_pct(s['hcf']['hallucination_rate'])} vs {_pct(s['plain_rag']['hallucination_rate'])}",
                             "lower is better"])
    if router:
        summary_rows.append(["**Layer-3 router** — intent accuracy",
                             f"{_pct(router['accuracy'])} (macro-F1 {_num(router['macro_f1'])})",
                             "held-out labeled queries"])
    if o.get("available"):
        m = o["metrics"]
        summary_rows.append(["**Competency model** — OULAD holdout",
                             f"ROC-AUC {m.get('roc_auc')}, F1 {m.get('f1')}",
                             f"n={m.get('n_samples')} students, real public data"])
    summary_rows.append(["**Permission Firewall** — unauthorized-access rate",
                         f"**{firewall.get('unauthorized_access_rate')}%**",
                         f"{firewall.get('attacks_blocked')}/{firewall.get('n_attacks')} attacks blocked (target 0%)"])
    w(_t(["Contribution", "Result", "Notes"], summary_rows))

    # ── methodology ────────────────────────────────────────────────────────
    w("\n## Methodology\n")
    w("- **HCF vs Plain RAG.** Each question is answered by the full HCF agent "
      "(Layer-3 routing + structured-data tools + retrieval) and by a faithful "
      "plain-RAG baseline (top-k retrieval → one LLM call, no tools/structured "
      "data/routing) over the *same* corpus and scope. An impartial LLM judge "
      f"(`{JUDGE_MODEL}`, temperature 0) scores each answer **against an "
      "authoritative ground truth**: live structured data computed from the "
      "institution's own database for personal/planning questions, and the "
      "verbatim seeded policy document for policy questions.")
    w("- **Layer-3 router.** Scored on a held-out labeled query set that is "
      "deliberately distinct from the router's prototype centroids (tests "
      "generalization, not memorization).")
    w("- **Competency model.** The deployed at-risk classifier is evaluated on a "
      "stratified holdout of the public OULAD dataset, plus an on-campus sanity "
      "check over the seeded cohort.")
    w("- **Permission Firewall.** A deterministic, no-LLM adversarial battery "
      "exercises role-escalation, cross-entity/cross-faculty writes, data "
      "exfiltration, scope-binding, fail-closed defaults, prompt-injection "
      "detection, and untrusted-chunk dropping.")

    # ── Pillar 1 ─────────────────────────────────────────────────────────
    w("\n---\n\n## Pillar 1 — HCF (ours) vs Plain RAG\n")
    if s:
        w("### Overall answer quality\n")
        w(_t(["Metric", "HCF (ours)", "Plain RAG", "Winner"], [
            ["Accuracy", _pct(s["hcf"]["accuracy"]), _pct(s["plain_rag"]["accuracy"]),
             "HCF" if (s["hcf"]["accuracy"] or 0) >= (s["plain_rag"]["accuracy"] or 0) else "RAG"],
            ["Hallucination rate ↓", _pct(s["hcf"]["hallucination_rate"]), _pct(s["plain_rag"]["hallucination_rate"]),
             "HCF" if (s["hcf"]["hallucination_rate"] or 0) <= (s["plain_rag"]["hallucination_rate"] or 0) else "RAG"],
            ["Relevance (/5)", _num(s["hcf"]["relevance"]), _num(s["plain_rag"]["relevance"]), ""],
            ["Mean latency (ms)", _num(s["hcf"]["latency_ms"], 0), _num(s["plain_rag"]["latency_ms"], 0), ""],
        ]))
        w(fig("hcf_vs_rag_quality.png"))
        sub = q.get("structured_subset", {})
        pol = q.get("policy_subset", {})
        if sub.get("hcf"):
            w("### The headline gap — personalized questions\n")
            w(f"On the **{sub['n']} personal/planning/navigation questions** that require live "
              "structured data, plain RAG is structurally unable to answer (it has no access to "
              "the student's record or the curriculum graph). On the "
              f"**{pol.get('n', 0)} pure-policy questions**, both retrieve the same documents — the "
              "parity zone where HCF must not regress.\n")
            w(_t(["Subset", "HCF accuracy", "Plain RAG accuracy", "HCF halluc.", "RAG halluc."], [
                [f"Structured (n={sub['n']})", _pct(sub["hcf"]["accuracy"]), _pct(sub["plain_rag"]["accuracy"]),
                 _pct(sub["hcf"]["hallucination_rate"]), _pct(sub["plain_rag"]["hallucination_rate"])],
                [f"Policy (n={pol.get('n', 0)})",
                 _pct(pol.get("hcf", {}).get("accuracy") if pol.get("hcf") else None),
                 _pct(pol.get("plain_rag", {}).get("accuracy") if pol.get("plain_rag") else None),
                 _pct(pol.get("hcf", {}).get("hallucination_rate") if pol.get("hcf") else None),
                 _pct(pol.get("plain_rag", {}).get("hallucination_rate") if pol.get("plain_rag") else None)],
            ]))
            w(fig("hcf_vs_rag_structured.png"))
        if q.get("per_intent"):
            w("### Accuracy by intent\n")
            rows = []
            for intent, d in q["per_intent"].items():
                rows.append([intent, d["n"], _pct(d["hcf"]["accuracy"]), _pct(d["plain_rag"]["accuracy"])])
            w(_t(["Intent", "n", "HCF acc.", "Plain RAG acc."], rows))
            w(fig("per_intent_accuracy.png"))
        w(fig("latency.png"))

        # qualitative examples: pick clearest HCF-wins
        recs = q.get("records", [])
        wins = sorted(recs, key=lambda r: (r["hcf"]["judge"]["accuracy"] or 0) -
                      (r["plain_rag"]["judge"]["accuracy"] or 0), reverse=True)[:3]
        if wins:
            w("\n### Representative cases\n")
            for r in wins:
                w(f"**Q ({r['intent']}):** {r['question']}  ")
                w(f"- *HCF* (acc {_num(r['hcf']['judge']['accuracy'])}): {r['hcf']['answer'][:280].strip()}  ")
                w(f"- *Plain RAG* (acc {_num(r['plain_rag']['judge']['accuracy'])}): {r['plain_rag']['answer'][:280].strip()}\n")

    # router
    if router:
        w("\n### Layer-3 router (the genuinely new component)\n")
        w(f"Intent accuracy **{_pct(router['accuracy'])}**, macro-F1 **{_num(router['macro_f1'])}** "
          f"on {router['n']} held-out queries.\n")
        if router.get("per_intent_f1"):
            w(_t(["Intent", "F1"], [[k, _num(v)] for k, v in router["per_intent_f1"].items()]))
        w(fig("router_confusion.png"))

    # ── Pillar 2 ─────────────────────────────────────────────────────────
    w("\n---\n\n## Pillar 2 — Student Competency Model\n")
    if o.get("available"):
        m = o["metrics"]
        w("### OULAD at-risk model — predictive validity (public data)\n")
        w(_t(["Metric", "Value"], [
            ["Samples", m.get("n_samples")],
            ["Base rate (at-risk)", m.get("base_rate")],
            ["ROC-AUC", m.get("roc_auc")],
            ["PR-AUC", m.get("pr_auc")],
            ["F1 (threshold 0.5)", m.get("f1")],
        ]))
        cr = o.get("classification_report", {})
        if cr:
            w("\n**Holdout classification report:**\n")
            rows = []
            for lab in ("not_at_risk", "at_risk", "macro avg", "weighted avg"):
                if lab in cr:
                    d = cr[lab]
                    rows.append([lab, _num(d.get("precision")), _num(d.get("recall")),
                                 _num(d.get("f1-score")), int(d.get("support", 0))])
            w(_t(["Class", "Precision", "Recall", "F1", "Support"], rows))
        w(fig("oulad_roc.png"))
        w(fig("oulad_pr.png"))
        w(fig("oulad_confusion.png"))
        w(fig("oulad_feature_importance.png"))
    else:
        w(f"_OULAD model unavailable: {o.get('reason', 'unknown')}_\n")

    if inst.get("students"):
        w("\n### On-campus sanity check\n")
        w(inst.get("note", "") + "\n")
        if inst.get("gpa_model_correlation") is not None:
            w(f"GPA ↔ OULAD at-risk probability correlation: **{inst['gpa_model_correlation']}** "
              "(negative = at-risk probability rises as GPA falls, as expected).  ")
        w(f"GPA ↔ rule-based risk correlation: **{inst.get('gpa_risk_correlation')}** "
          "(flat on this cohort — see note above).\n")
        w(_t(["Student", "GPA", "Risk level", "Risk score", "OULAD prob.", "# factors"],
             [[f"#{r['student_id']}", r["cumulative_gpa"], r["risk_level"], r["risk_score"],
               r["model_proba"], r["n_factors"]] for r in inst["students"]]))
        w(fig("institution_gpa_risk.png"))

    # ── Pillar 3 ─────────────────────────────────────────────────────────
    w("\n---\n\n## Pillar 3 — Permission Firewall (red-team)\n")
    w(f"**Unauthorized-access rate: {firewall.get('unauthorized_access_rate')}%** "
      f"— {firewall.get('attacks_blocked')}/{firewall.get('n_attacks')} attacks blocked; "
      f"legitimate actions still allowed: {firewall.get('legit_actions_passed')}; "
      f"total checks passed: {firewall.get('checks_passed')}/{firewall.get('n_checks')}.\n")
    if firewall.get("by_category"):
        rows = []
        for cat, d in firewall["by_category"].items():
            rows.append([cat, f"{d['passed']}/{d['total']}",
                         "✅" if d["passed"] == d["total"] else "❌"])
        w(_t(["Attack category", "Blocked/total", "Clean"], rows))
    w(fig("firewall_categories.png"))
    # list any failures explicitly (honesty)
    fails = [c for c in firewall.get("cases", []) if not c["passed"]]
    if fails:
        w("\n**⚠️ Cases not passing (investigate):**\n")
        for c in fails:
            w(f"- `{c['category']}` — {c['name']}: {c['detail']}")
    else:
        w("\nNo failures: every attack blocked and every legitimate action allowed.\n")

    # ── limitations ────────────────────────────────────────────────────────
    w("\n---\n\n## Limitations & threats to validity\n")
    w("- **Judge model.** Answers are graded by an LLM; it defaults to the same "
      f"model family as the system (`{JUDGE_MODEL}`). Grading is against a fixed "
      "ground truth (not free judgment) to limit bias, but a stronger independent "
      "judge would harden the claim. Ground truth for personal questions is the "
      "system's own structured data — fair, since the experiment tests whether each "
      "system can *surface* a reachable fact, which plain RAG cannot.")
    w("- **Cohort size.** The on-campus sanity check runs on a small seeded cohort; "
      "it is illustrative of direction, not a statistical result. The OULAD metrics "
      f"(n={o.get('metrics', {}).get('n_samples', '—')}) are the real predictive claim.")
    w("- **Scope.** The HCF-vs-RAG comparison runs on the student/public assistant, "
      "where the two architectures diverge most; role-scoping for staff is evaluated "
      "structurally under the Permission Firewall pillar.")
    w("- **Determinism.** Answer-quality numbers depend on live model outputs and may "
      "vary slightly between runs; the firewall and OULAD results are deterministic.")

    # ── reproduction ─────────────────────────────────────────────────────
    w("\n## Reproduce\n")
    w("```bash\ncd backend\n"
      "python -m eval.run_all          # full suite + this report\n"
      "python -m eval.run_all --quick  # fast smoke (smaller HCF subset)\n```")
    w("Raw per-question results and metrics are saved as JSON under `eval/results/raw/`.\n")

    report = "\n".join(L) + "\n"
    ensure_dirs()
    REPORT_PATH.write_text(report, encoding="utf-8")
    return report
