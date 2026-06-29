"""Run all three evaluation pillars and build EVALUATION_RESULTS.md.

    python -m eval.run_all            # full suite
    python -m eval.run_all --quick    # smaller HCF question subset (fast smoke)
    python -m eval.run_all --only firewall,competency   # subset of pillars
"""

from __future__ import annotations

import argparse
import asyncio
import logging
from datetime import datetime, timezone

from app.database import async_session, engine
from eval import pillar_competency, pillar_firewall, pillar_hcf, report, visualize
from eval.common import REPORT_PATH, load_json, save_json

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
log = logging.getLogger("eval.run")


async def main(quick: bool, only: set[str]) -> None:
    hcf_res: dict = {}
    comp_res: dict = {}
    fw_res: dict = {}

    async with async_session() as db:
        if "firewall" in only:
            log.info("=== Pillar 3: Permission Firewall red-team ===")
            fw_res = await pillar_firewall.run(db)
            save_json("firewall", fw_res)
            log.info("firewall unauthorized-access rate: %.1f%%", fw_res["unauthorized_access_rate"])

        if "competency" in only:
            log.info("=== Pillar 2: Student Competency Model ===")
            comp_res = await pillar_competency.run(db)
            save_json("competency", comp_res)
            m = comp_res.get("oulad", {}).get("metrics", {})
            log.info("OULAD ROC-AUC=%s F1=%s", m.get("roc_auc"), m.get("f1"))

        if "hcf" in only:
            log.info("=== Pillar 1: HCF vs Plain RAG (this calls the live model — be patient) ===")
            hcf_res = await pillar_hcf.run(db, quick=quick)
            save_json("hcf", hcf_res)
            sys = hcf_res.get("answer_quality", {}).get("systems", {})
            if sys:
                log.info("HCF acc=%.3f  RAG acc=%.3f", sys["hcf"]["accuracy"] or 0,
                         sys["plain_rag"]["accuracy"] or 0)

    await engine.dispose()

    # Pillars not run this time are reused from their last saved results, so a
    # report can be rebuilt after re-running just one pillar.
    fw_res = fw_res or load_json("firewall") or {}
    comp_res = comp_res or load_json("competency") or {}
    hcf_res = hcf_res or load_json("hcf") or {}

    log.info("Building figures...")
    figs = visualize.build_all(hcf_res, comp_res, fw_res)

    log.info("Writing report...")
    meta = {"timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), "quick": quick}
    report.build_report(hcf_res, comp_res, fw_res, figs, meta)
    log.info("DONE -> %s", REPORT_PATH)
    print(f"\nReport written to: {REPORT_PATH}")
    print(f"Figures: {len(figs)}  |  raw JSON: eval/results/raw/")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--quick", action="store_true", help="smaller HCF question subset")
    ap.add_argument("--only", default="hcf,competency,firewall",
                    help="comma-separated pillars to run (hcf,competency,firewall)")
    args = ap.parse_args()
    only = {p.strip() for p in args.only.split(",") if p.strip()}
    asyncio.run(main(args.quick, only))
