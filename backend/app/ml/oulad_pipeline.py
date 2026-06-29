"""OULAD at-risk model — feature engineering, training, evaluation (Enhancement #2, sub-part 3).

Trains a real supervised classifier on the **Open University Learning Analytics
Dataset (OULAD)** to predict whether a student is *at risk* (final result Fail or
Withdrawn) from features observable EARLY in a course. The feature set is chosen
to be reconstructable from our own institution's data so the trained model can
also score our students (see ``competency_predictor``):

    studied_credits        course load
    num_of_prev_attempts   retake history
    early_avg_score        mean score on early assessments (0-100)
    early_submission_ratio fraction of early assessments actually submitted

We deliberately exclude OULAD-only signals (VLE clickstream, demographics) from
the deployed model so it transfers; they're reported in the notebook-style EDA
only. Target: ``final_result in {Fail, Withdrawn}`` -> 1.

Run:  python -m app.ml.train_oulad
"""

from __future__ import annotations

import logging
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    average_precision_score,
    classification_report,
    f1_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split

logger = logging.getLogger(__name__)

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "oulad"
ARTIFACT_PATH = Path(__file__).resolve().parent / "artifacts" / "oulad_at_risk.joblib"

# Assessments scheduled on/before this day-offset count as "early" (~first 40%
# of a typical ~260-day OULAD presentation). Mirrors how an institution would
# only have early-semester signal when intervening.
EARLY_CUTOFF_DAY = 100

FEATURES = [
    "studied_credits",
    "num_of_prev_attempts",
    "early_avg_score",
    "early_submission_ratio",
]


def _require_dataset() -> None:
    needed = ["studentInfo.csv", "assessments.csv", "studentAssessment.csv"]
    missing = [f for f in needed if not (DATA_DIR / f).exists()]
    if missing:
        raise FileNotFoundError(
            f"OULAD files missing from {DATA_DIR}: {missing}. Download the dataset "
            "(https://analyse.kmi.open.ac.uk/open-dataset) and extract the CSVs there."
        )


def build_features() -> pd.DataFrame:
    """Join OULAD tables into one row per (student, module, presentation) with
    the transfer feature set + binary ``at_risk`` target."""
    _require_dataset()
    info = pd.read_csv(DATA_DIR / "studentInfo.csv")
    assess = pd.read_csv(DATA_DIR / "assessments.csv")
    sassess = pd.read_csv(DATA_DIR / "studentAssessment.csv")

    key = ["code_module", "code_presentation"]

    # Early assessments per presentation (exams have NaN date -> treated as late).
    early = assess[assess["date"].fillna(9999) <= EARLY_CUTOFF_DAY]
    early_ids = set(early["id_assessment"])
    # how many early assessments each presentation scheduled
    early_count = (
        early.groupby(key)["id_assessment"].count().rename("n_early").reset_index()
    )

    # A student's early submissions + scores
    se = sassess[sassess["id_assessment"].isin(early_ids)].merge(
        assess[["id_assessment", *key]], on="id_assessment", how="left"
    )
    per_student_early = (
        se.groupby(["id_student", *key])
        .agg(early_avg_score=("score", "mean"), n_submitted=("id_assessment", "count"))
        .reset_index()
    )

    df = info.merge(per_student_early, on=["id_student", *key], how="left")
    df = df.merge(early_count, on=key, how="left")

    df["early_avg_score"] = df["early_avg_score"].fillna(0.0)
    df["n_submitted"] = df["n_submitted"].fillna(0.0)
    df["n_early"] = df["n_early"].fillna(0.0)
    df["early_submission_ratio"] = np.where(
        df["n_early"] > 0, df["n_submitted"] / df["n_early"], 0.0
    ).clip(0, 1)

    df["at_risk"] = df["final_result"].isin(["Fail", "Withdrawn"]).astype(int)
    return df[[*FEATURES, "at_risk"]].dropna(subset=FEATURES)


def train(test_size: float = 0.2, seed: int = 42) -> dict:
    """Train + evaluate the at-risk classifier; serialize it. Returns metrics."""
    df = build_features()
    X = df[FEATURES].to_numpy(dtype=float)
    y = df["at_risk"].to_numpy(dtype=int)

    X_tr, X_te, y_tr, y_te = train_test_split(
        X, y, test_size=test_size, random_state=seed, stratify=y
    )

    model = RandomForestClassifier(
        n_estimators=300,
        max_depth=8,
        min_samples_leaf=20,
        class_weight="balanced",
        random_state=seed,
        n_jobs=-1,
    )
    model.fit(X_tr, y_tr)

    proba = model.predict_proba(X_te)[:, 1]
    preds = (proba >= 0.5).astype(int)
    metrics = {
        "n_samples": int(len(df)),
        "n_at_risk": int(y.sum()),
        "base_rate": round(float(y.mean()), 4),
        "roc_auc": round(float(roc_auc_score(y_te, proba)), 4),
        "pr_auc": round(float(average_precision_score(y_te, proba)), 4),
        "f1": round(float(f1_score(y_te, preds)), 4),
        "feature_importance": {
            f: round(float(w), 4) for f, w in zip(FEATURES, model.feature_importances_)
        },
    }

    ARTIFACT_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {"model": model, "features": FEATURES, "metrics": metrics, "cutoff_day": EARLY_CUTOFF_DAY},
        ARTIFACT_PATH,
    )
    logger.info("Saved OULAD model -> %s", ARTIFACT_PATH)
    logger.info("\n%s", classification_report(y_te, preds, target_names=["ok", "at_risk"]))
    return metrics
