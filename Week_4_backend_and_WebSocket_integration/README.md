# AtmoGraph backend (experimental)

FastAPI service that loads the existing GraphSAGE-style model and its saved
weights, runs inference on the graph in `graph_tensors.npz`, and serves the
results. **It does not retrain anything.**

> **Experimental:** the training labels are simulated (13 of 382 companies).
> Predictions are for pipeline testing, not validated real-world delay forecasts.

## 1. Files this backend needs

Put these in the `backend` folder, next to `main.py` (or in `backend\data\`):

- `graph_tensors.npz` (from `GNN_Training_Data\GNN_Training_Data\`)
- `model_weights.pt` (from `delay_gnn_outputs\`)

If you leave them where the training script put them, the backend also finds
them automatically when `GNN_Training_Data` and `delay_gnn_outputs` sit next to
the `backend` folder.

- `company_names.csv` (columns `node_index,company_id,company_name`) - maps each
  model node to its company. It is matched by the `node_index` column, never by
  row order. The `.npz` itself has no names, so without this file `company_id`
  and `company_name` are `null`. Problems with this file never stop predictions;
  they appear as `warnings` in `/health` and `/predictions`.

## 2. Run on Windows (Command Prompt or PowerShell)

```
cd path\to\your\project\backend
python -m venv venv
venv\Scripts\activate
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

PowerShell may block activation; if so run once:
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

## 3. Endpoints

- http://localhost:8000/health - load status (HTTP 503 if something failed)
- http://localhost:8000/predictions - predictions for all 382 companies
- http://localhost:8000/docs - interactive API docs

## Troubleshooting

- **503 from /health:** the `error` field says which file is missing or invalid.
- **Custom locations:** set `ATMOGRAPH_NPZ_PATH`, `ATMOGRAPH_WEIGHTS_PATH`, or
  `ATMOGRAPH_NAMES_PATH` to full file paths.
- **Port in use:** change `--port 8000`.
