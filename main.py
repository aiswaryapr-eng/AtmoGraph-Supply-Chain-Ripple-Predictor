"""
AtmoGraph Supply Chain Ripple Effect Predictor - FastAPI backend
=================================================================

Serves predictions from the EXISTING experimental GraphSAGE-style model.

- No retraining happens here. Saved weights are loaded as-is.
- The model class below is copied unchanged from train_delay_gnn.py
  (importing that script would re-run training, so it is NOT imported).
- Predictions are EXPERIMENTAL: the training labels are simulated and only
  13 of 382 companies are labeled. They are not validated real-world delay
  predictions.

Run (from inside the backend folder):
    python -m uvicorn main:app --reload --port 8000
"""

from __future__ import annotations

import csv
import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Optional

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

try:
    import torch
    from torch import nn
except ImportError as exc:  # pragma: no cover
    raise SystemExit(
        "PyTorch is missing. Run: python -m pip install -r requirements.txt"
    ) from exc

logger = logging.getLogger("atmograph")
logging.basicConfig(level=logging.INFO)

BASE_DIR = Path(__file__).resolve().parent

EXPECTED_NODES = 382
EXPECTED_FEATURES = 71

DISCLAIMER = (
    "EXPERIMENTAL. The model was trained on simulated delay labels (only 13 of "
    "382 companies are labeled). Values are not validated real-world delay "
    "predictions and must not be presented as such. No event-level disruption "
    "inputs are used."
)

# ---------------------------------------------------------------------------
# File locations
# Override with environment variables, otherwise the first existing candidate
# is used. Candidates cover the layouts used by the training script.
# ---------------------------------------------------------------------------
_NPZ_CANDIDATES = [
    BASE_DIR / "graph_tensors.npz",
    BASE_DIR / "data" / "graph_tensors.npz",
    BASE_DIR / "model" / "graph_tensors.npz",
    BASE_DIR.parent / "GNN_Training_Data" / "GNN_Training_Data" / "graph_tensors.npz",
    BASE_DIR.parent / "GNN_Training_Data" / "graph_tensors.npz",
]
_WEIGHT_CANDIDATES = [
    BASE_DIR / "model_weights.pt",
    BASE_DIR / "data" / "model_weights.pt",
    BASE_DIR / "model" / "model_weights.pt",
    BASE_DIR.parent / "delay_gnn_outputs" / "model_weights.pt",
]
_NAMES_CANDIDATES = [
    BASE_DIR / "company_names.csv",
    BASE_DIR / "data" / "company_names.csv",
]


def _resolve(env_var: str, candidates: list[Path]) -> tuple[Optional[Path], list[Path]]:
    """Return (chosen path or None, list of paths that were tried)."""
    override = os.environ.get(env_var)
    if override:
        p = Path(override).expanduser()
        return (p if p.exists() else None), [p]
    for p in candidates:
        if p.exists():
            return p, candidates
    return None, candidates


# ---------------------------------------------------------------------------
# Model architecture - identical to train_delay_gnn.py (do not change, or the
# saved weights will no longer match).
# ---------------------------------------------------------------------------
class GraphSAGERegressor(nn.Module):
    def __init__(self, input_dim, hidden_dim=32):
        super().__init__()
        self.self_layer = nn.Linear(input_dim, hidden_dim)
        self.neigh_layer = nn.Linear(input_dim, hidden_dim)
        self.hidden = nn.Linear(hidden_dim, 16)
        self.output = nn.Linear(16, 1)
        self.relu = nn.ReLU()

    def forward(self, features, adjacency):
        neighbours = adjacency @ features
        h = self.relu(self.self_layer(features) + self.neigh_layer(neighbours))
        h = self.relu(self.hidden(h))
        return self.output(h).squeeze(-1)


# ---------------------------------------------------------------------------
# Loading helpers
# ---------------------------------------------------------------------------
class BackendError(Exception):
    """A readable, user-facing startup error."""


def _build_adjacency(edge_index: np.ndarray, n_nodes: int) -> np.ndarray:
    """Row-normalised incoming-neighbour matrix (source -> target).
    Same construction as the training script."""
    src, dst = edge_index
    adj = np.zeros((n_nodes, n_nodes), dtype=np.float32)
    adj[dst, src] = 1.0
    degree = adj.sum(axis=1, keepdims=True)
    degree[degree == 0] = 1.0
    return adj / degree


def _load_company_names(
    n_nodes: int,
) -> tuple[dict[int, dict[str, Optional[str]]], Optional[str], list[str]]:
    """Load company_names.csv (columns: node_index, company_id, company_name).

    The mapping is keyed by the explicit node_index column - NOT by CSV row
    order. Problems here never stop the predictions from being served; they are
    returned as warnings and shown in /health and /predictions, and the affected
    company_id / company_name fields stay null (nothing is guessed).
    """
    path, _ = _resolve("ATMOGRAPH_NAMES_PATH", _NAMES_CANDIDATES)
    if path is None:
        return {}, None, [
            "company_names.csv not found; company_id and company_name will be null."
        ]

    warnings: list[str] = []
    lookup: dict[int, dict[str, Optional[str]]] = {}
    try:
        with open(path, newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            needed = {"node_index", "company_id", "company_name"}
            if not reader.fieldnames or not needed.issubset(reader.fieldnames):
                return {}, str(path), [
                    f"{path.name} must have the columns node_index, company_id, "
                    "company_name; company names were not loaded."
                ]
            for line_no, row in enumerate(reader, start=2):
                try:
                    idx = int(row["node_index"])
                except (TypeError, ValueError):
                    warnings.append(f"{path.name} line {line_no}: invalid node_index, row skipped.")
                    continue
                if not 0 <= idx < n_nodes:
                    warnings.append(f"{path.name} line {line_no}: node_index {idx} out of range, row skipped.")
                    continue
                if idx in lookup:
                    warnings.append(f"{path.name}: duplicate node_index {idx}; first entry kept.")
                    continue
                lookup[idx] = {
                    "company_id": (row.get("company_id") or "").strip() or None,
                    "company_name": (row.get("company_name") or "").strip() or None,
                }
    except OSError as exc:
        return {}, str(path), [f"Could not read {path}: {exc}"]

    ids = [v["company_id"] for v in lookup.values() if v["company_id"]]
    if len(ids) != len(set(ids)):
        warnings.append(f"{path.name} contains duplicate company_id values.")
    if len(lookup) != n_nodes:
        warnings.append(
            f"{path.name} covers {len(lookup)} of {n_nodes} nodes; "
            "the rest will have null company_id and company_name."
        )
    return lookup, str(path), warnings


def _decode_one_hot(x: np.ndarray, names: list[str], prefix: str) -> list[Optional[str]]:
    """Recover sector/segment labels from the one-hot feature columns."""
    cols = [i for i, n in enumerate(names) if n.startswith(prefix)]
    if not cols:
        return [None] * x.shape[0]
    sub = x[:, cols]
    out: list[Optional[str]] = []
    for row in sub:
        if row.max() > 0.5:
            out.append(names[cols[int(row.argmax())]][len(prefix):])
        else:
            out.append(None)
    return out


def load_everything() -> dict[str, Any]:
    """Load graph + weights, run one forward pass, and return the cached result."""
    # --- graph ---
    npz_path, tried = _resolve("ATMOGRAPH_NPZ_PATH", _NPZ_CANDIDATES)
    if npz_path is None:
        raise BackendError(
            "graph_tensors.npz not found. Looked in:\n  "
            + "\n  ".join(str(p) for p in tried)
            + "\nCopy it next to main.py (or set ATMOGRAPH_NPZ_PATH)."
        )
    weights_path, tried_w = _resolve("ATMOGRAPH_WEIGHTS_PATH", _WEIGHT_CANDIDATES)
    if weights_path is None:
        raise BackendError(
            "model_weights.pt not found. Looked in:\n  "
            + "\n  ".join(str(p) for p in tried_w)
            + "\nCopy it next to main.py (or set ATMOGRAPH_WEIGHTS_PATH)."
        )

    try:
        data = np.load(npz_path, allow_pickle=True)
        required = ["x", "edge_index", "labeled_node_index", "y_simulated_delay_days"]
        missing = [k for k in required if k not in data.files]
        if missing:
            raise BackendError(f"graph_tensors.npz is missing arrays: {missing}")
        x = data["x"].astype(np.float32)
        edge_index = data["edge_index"].astype(np.int64)
        labeled_idx = data["labeled_node_index"].astype(np.int64)
        y_sim = data["y_simulated_delay_days"].astype(np.float32).reshape(-1)
        feature_names = (
            [str(s) for s in data["feature_names"]] if "feature_names" in data.files else []
        )
        node_index = (
            data["node_index"].astype(np.int64)
            if "node_index" in data.files
            else np.arange(x.shape[0], dtype=np.int64)
        )
    except BackendError:
        raise
    except Exception as exc:
        raise BackendError(f"Could not read {npz_path}: {exc}") from exc

    n_nodes, n_features = x.shape
    if n_nodes != EXPECTED_NODES or n_features != EXPECTED_FEATURES:
        raise BackendError(
            f"Unexpected graph shape {x.shape}; expected "
            f"({EXPECTED_NODES}, {EXPECTED_FEATURES})."
        )
    if edge_index.ndim != 2 or edge_index.shape[0] != 2:
        raise BackendError(f"edge_index must have shape (2, E); got {edge_index.shape}.")
    if edge_index.size and (edge_index.min() < 0 or edge_index.max() >= n_nodes):
        raise BackendError("edge_index contains node ids outside the valid range.")
    if not np.isfinite(x).all():
        raise BackendError("Node features contain NaN or infinite values.")
    if len(labeled_idx) != len(y_sim):
        raise BackendError("labeled_node_index and y_simulated_delay_days differ in length.")

    # --- model + weights (inference only) ---
    model = GraphSAGERegressor(n_features)
    try:
        state = torch.load(weights_path, map_location="cpu", weights_only=True)
        model.load_state_dict(state)
    except Exception as exc:
        raise BackendError(
            f"Could not load weights from {weights_path}: {exc}\n"
            "The weights must come from the GraphSAGERegressor in train_delay_gnn.py."
        ) from exc
    model.eval()

    adj = _build_adjacency(edge_index, n_nodes)
    with torch.no_grad():
        raw = model(torch.from_numpy(x), torch.from_numpy(adj)).numpy()
    if not np.isfinite(raw).all():
        raise BackendError("Model produced non-finite predictions.")

    sectors = _decode_one_hot(x, feature_names, "sector_")
    segments = _decode_one_hot(x, feature_names, "segment_")
    names_lookup, names_path, name_warnings = _load_company_names(n_nodes)
    label_map = {int(i): float(v) for i, v in zip(labeled_idx, y_sim)}

    records = []
    for i in range(n_nodes):
        nid = int(node_index[i])
        info = names_lookup.get(nid, {})
        records.append(
            {
                "node_index": nid,
                "company_id": info.get("company_id"),
                "company_name": info.get("company_name"),
                "sector": sectors[i],
                "segment": segments[i],
                # Clipped at 0 days, as the training script does for its CSV output.
                "predicted_delay_days": round(float(max(raw[i], 0.0)), 4),
                "raw_model_output": round(float(raw[i]), 4),
                "has_simulated_label": nid in label_map,
                "simulated_label_days": label_map.get(nid),
            }
        )

    return {
        "records": records,
        "meta": {
            "model": "GraphSAGE-style regression prototype (weights not retrained)",
            "nodes": int(n_nodes),
            "edges": int(edge_index.shape[1]),
            "input_features": int(n_features),
            "labeled_companies": int(len(labeled_idx)),
            "company_names_available": bool(names_lookup),
            "companies_with_names": int(
                sum(1 for v in names_lookup.values() if v.get("company_name"))
            ),
            "warnings": name_warnings,
            "files": {
                "graph": str(npz_path),
                "weights": str(weights_path),
                "company_names": names_path,
            },
        },
    }


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
STATE: dict[str, Any] = {"ready": False, "error": None, "records": [], "meta": {}}


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        loaded = load_everything()
        STATE.update(ready=True, error=None, **loaded)
        logger.info("Model and graph loaded: %d predictions generated.", len(loaded["records"]))
    except BackendError as exc:
        STATE.update(ready=False, error=str(exc))
        logger.error("Startup failed: %s", exc)
    except Exception as exc:  # unexpected
        STATE.update(ready=False, error=f"Unexpected error: {exc}")
        logger.exception("Unexpected startup failure")
    yield


app = FastAPI(
    title="AtmoGraph Supply Chain Ripple Effect Predictor API",
    description="Experimental delay predictions from a GraphSAGE-style model trained on simulated labels.",
    version="0.1.0",
    lifespan=lifespan,
)

# Allow a local React dev server to call this API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    """Reports whether the model and graph loaded successfully."""
    body = {
        "status": "ok" if STATE["ready"] else "error",
        "model_loaded": STATE["ready"],
        "predictions_available": len(STATE["records"]),
        "experimental": True,
        "labels_are_simulated": True,
        "error": STATE["error"],
        **({"details": STATE["meta"]} if STATE["ready"] else {}),
    }
    return JSONResponse(body, status_code=200 if STATE["ready"] else 503)


@app.get("/predictions")
def predictions():
    """Experimental predicted delay (days) for all 382 companies."""
    if not STATE["ready"]:
        raise HTTPException(
            status_code=503,
            detail={"message": "Model or graph data failed to load.", "error": STATE["error"]},
        )
    return {
        "experimental": True,
        "labels_are_simulated": True,
        "disclaimer": DISCLAIMER,
        "count": len(STATE["records"]),
        "meta": STATE["meta"],
        "predictions": STATE["records"],
    }
