"""Train the OULAD at-risk classifier (Enhancement #2, sub-part 3).

Usage:
    python -m app.ml.train_oulad

Requires the OULAD CSVs in ``backend/data/oulad/`` (download from
https://analyse.kmi.open.ac.uk/open-dataset). Writes the serialized model to
``app/ml/artifacts/oulad_at_risk.joblib`` and prints evaluation metrics.
"""

import json
import logging

from app.ml.oulad_pipeline import train

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")


if __name__ == "__main__":
    metrics = train()
    print("\n=== OULAD at-risk model — evaluation ===")
    print(json.dumps(metrics, indent=2))
