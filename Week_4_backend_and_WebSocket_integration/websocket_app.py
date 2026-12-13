"""Add a WebSocket endpoint to the existing FastAPI app without editing main.py.

Run from the backend directory with:
    python -m uvicorn websocket_app:app --reload --port 8000
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import logging
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect

from main import STATE, app

logger = logging.getLogger("atmograph.websocket")
POLL_INTERVAL_SECONDS = 1.0
HEARTBEAT_INTERVAL_SECONDS = 20.0


def _snapshot_fingerprint(records: list[dict[str, Any]]) -> str:
    """Stable fingerprint used to publish only genuinely changed predictions."""
    payload = json.dumps(records, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


@app.websocket("/ws/predictions")
async def prediction_updates(websocket: WebSocket) -> None:
    """Stream the cached predictions and subsequent changes to backend STATE.

    This endpoint does not rerun inference, retrain the model, or alter weights.
    The current backend computes predictions at startup; a new update is sent
    only if another backend process/component changes STATE['records'].
    """
    await websocket.accept()

    if not STATE.get("ready"):
        await websocket.send_json({
            "type": "error",
            "message": "Predictions are not ready.",
            "detail": STATE.get("error"),
        })
        await websocket.close(code=1011)
        return

    last_fingerprint: str | None = None
    last_heartbeat = asyncio.get_running_loop().time()

    try:
        while True:
            if STATE.get("ready"):
                records = STATE.get("records", [])
                fingerprint = _snapshot_fingerprint(records)
                if fingerprint != last_fingerprint:
                    await websocket.send_json({
                        "type": "prediction_update",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "count": len(records),
                        "experimental": True,
                        "labels_are_simulated": True,
                        "meta": STATE.get("meta", {}),
                        "predictions": records,
                    })
                    last_fingerprint = fingerprint
                    last_heartbeat = asyncio.get_running_loop().time()

            now = asyncio.get_running_loop().time()
            if now - last_heartbeat >= HEARTBEAT_INTERVAL_SECONDS:
                await websocket.send_json({
                    "type": "heartbeat",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                })
                last_heartbeat = now

            await asyncio.sleep(POLL_INTERVAL_SECONDS)
    except WebSocketDisconnect:
        logger.info("Prediction WebSocket client disconnected")
    except Exception:
        logger.exception("Prediction WebSocket stream failed")
        try:
            await websocket.close(code=1011)
        except Exception:
            pass
