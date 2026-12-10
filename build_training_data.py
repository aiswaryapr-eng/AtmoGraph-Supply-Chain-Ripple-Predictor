"""Prepare AtmoGraph GNN training data. Reads originals read-only; writes only to this folder.
Does NOT train a model. simulated_delay_days are ARTIFICIAL TEST LABELS, not real delays."""
import json, os, numpy as np, pandas as pd

SRC = "/mnt/user-data/uploads"
OUT = os.path.dirname(os.path.abspath(__file__))
nf = pd.read_csv(f"{SRC}/clean_node_features.csv")
mp = pd.read_csv(f"{SRC}/company_id_mapping.csv")
ed = pd.read_csv(f"{SRC}/edge_index.csv")
lb = pd.read_csv(f"{SRC}/simulated_delay_labels.csv")

SECTOR = [c for c in nf if c.startswith("sector_")]
SEGMENT = [c for c in nf if c.startswith("segment_")]
MINMAX = ["disruption_count_minmax", "supplier_count_log_minmax", "customer_count_log_minmax"]
RAW = ["disruption_count", "supplier_count", "customer_count"]
FEAT72 = MINMAX + SECTOR + SEGMENT                       # the 72 node features
LEAK = ["disruption_count", "disruption_count_minmax"]    # derived from the same disruption news as the labels
MODEL = [c for c in FEAT72 if c not in LEAK]              # 71 leakage-safe model inputs
assert len(FEAT72) == 72 and len(MODEL) == 71

# ---- validation ----
v = {}
N = len(nf)
v["nodes"] = N
v["nf_company_id_unique_nonblank"] = bool(nf.company_id.is_unique and (nf.company_id.str.strip() != "").all())
v["node_index_contiguous_0_to_N-1"] = nf.node_index.tolist() == list(range(N))
m = nf[["node_index", "company_id", "company_name"]].merge(mp, on="node_index", suffixes=("_nf", "_mp"))
v["mapping_rows_matched"] = len(m)
v["mapping_id_mismatches"] = int((m.company_id_nf != m.company_id_mp).sum())
v["mapping_name_mismatches"] = int((m.company_name_nf != m.company_name_mp).sum())
v["labels_rows"] = len(lb)
v["label_ids_unique"] = bool(lb.company_id.is_unique)
v["label_ids_missing_from_nodes"] = lb.loc[~lb.company_id.isin(nf.company_id), "company_id"].tolist()
v["edges"] = len(ed)
v["edge_out_of_range"] = int(((ed < 0) | (ed >= N)).any(axis=1).sum())
v["edge_self_loops"] = int((ed.source_index == ed.target_index).sum())
v["edge_duplicates"] = int(ed.duplicated().sum())
v["node_feature_nulls"] = int(nf[FEAT72 + RAW].isna().sum().sum())
v["node_feature_nonfinite"] = int((~np.isfinite(nf[FEAT72 + RAW].to_numpy(float))).sum())
assert v["nf_company_id_unique_nonblank"] and v["node_index_contiguous_0_to_N-1"]
assert v["mapping_id_mismatches"] == 0 and not v["label_ids_missing_from_nodes"] and v["edge_out_of_range"] == 0

# ---- splits: labeled vs unlabeled (join on company_id, no invented values) ----
lab = nf[["node_index", "company_id", "company_name"]].merge(
    lb[["company_id", "simulated_delay_days", "label_source"]], on="company_id", how="inner")
lab = lab.rename(columns={"company_name": "company_name_node_features"})
lab["is_simulated_label"] = True
lab["label_warning"] = "ARTIFICIAL TEST LABEL - NOT A REAL OBSERVED DELAY"
lab = lab.sort_values("node_index").reset_index(drop=True)
unl = nf.loc[~nf.company_id.isin(lb.company_id), ["node_index", "company_id", "company_name"]].reset_index(drop=True)
assert len(lab) + len(unl) == N and not set(lab.node_index) & set(unl.node_index)
v["labeled_nodes"], v["unlabeled_nodes"] = len(lab), len(unl)
v["label_source_values"] = sorted(lab.label_source.unique().tolist())
v["simulated_delay_days_distribution"] = {str(k): int(c) for k, c in lab.simulated_delay_days.value_counts().sort_index().items()}
v["label_name_differences_vs_node_features"] = [
    {"company_id": r.company_id, "labels_file": r.company_name, "node_features_file": r.company_name_node_features}
    for r in lb.merge(lab[["company_id", "company_name_node_features"]]).itertuples()
    if r.company_name != r.company_name_node_features]

# ---- leakage evidence ----
v["leakage_disruption_count_nonzero_nodes"] = int((nf.disruption_count > 0).sum())
v["leakage_disruption_nonzero_set_equals_labeled_set"] = set(nf.loc[nf.disruption_count > 0, "company_id"]) == set(lb.company_id)
v["leakage_excluded_from_model_input"] = LEAK
v["supplier_count_equals_in_degree"] = bool((nf.supplier_count.values == np.bincount(ed.target_index, minlength=N)).all())
v["customer_count_equals_out_degree"] = bool((nf.customer_count.values == np.bincount(ed.source_index, minlength=N)).all())
v["model_input_has_no_label_or_id_columns"] = not set(MODEL) & {"simulated_delay_days", "label_source", "company_id", "company_name"}

# ---- write files ----
nf.to_csv(f"{OUT}/node_features_full.csv", index=False)                     # all 80 original columns, unchanged
nf[["node_index"] + MODEL].to_csv(f"{OUT}/node_features_model_input.csv", index=False)
ed.to_csv(f"{OUT}/edge_index.csv", index=False)                             # directed source_index -> target_index
lab.to_csv(f"{OUT}/labels_simulated_labeled_nodes.csv", index=False)
unl.to_csv(f"{OUT}/unlabeled_nodes.csv", index=False)
man = [{"column": c, "role": ("EXCLUDED_leakage_risk" if c in LEAK else "model_input"),
        "group": ("scaled_count" if c in MINMAX else "sector_onehot" if c in SECTOR else "segment_onehot"),
        "in_72_node_features": True} for c in FEAT72]
man += [{"column": c, "role": "reference_only_not_model_input" + ("_leakage_risk" if c in LEAK else "_redundant_raw_count"),
         "group": "raw_count", "in_72_node_features": False} for c in RAW]
pd.DataFrame(man).to_csv(f"{OUT}/feature_manifest.csv", index=False)
np.savez_compressed(f"{OUT}/graph_tensors.npz",
    x=nf[MODEL].to_numpy(np.float32), edge_index=ed.to_numpy(np.int64).T,   # shape (2, E), directed
    node_index=nf.node_index.to_numpy(np.int64), feature_names=np.array(MODEL),
    labeled_node_index=lab.node_index.to_numpy(np.int64),
    y_simulated_delay_days=lab.simulated_delay_days.to_numpy(np.float32),
    labels_are_simulated=np.array(True))
v["tensor_shapes"] = {"x": [N, len(MODEL)], "edge_index": [2, len(ed)], "labeled_y": [len(lab)]}
json.dump(v, open(f"{OUT}/validation_report.json", "w"), indent=2, default=str)
print(json.dumps(v, indent=2, default=str))
