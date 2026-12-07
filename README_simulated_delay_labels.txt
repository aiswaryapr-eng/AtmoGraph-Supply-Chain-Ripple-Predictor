simulated_delay_labels.csv - DOCUMENTATION
==========================================
WARNING: ARTIFICIAL TESTING LABELS. NOT REAL DELAY DATA.

The simulated_delay_days values are synthetic, rule-based placeholders for
pipeline/model testing in the AtmoGraph supply-chain GNN project. They are NOT
observed, reported, or verified delays and must not be presented as actual
delays or used for real-world conclusions.

Source: gnn_disruption_features.csv (unchanged). That source is itself test data
(is_test_data=True, feature_provenance=rule_based_test_fixture_not_verified).

Rules
- Rows with missing company_id were excluded (3 rows: Ford, Rivian, TSMC).
  No company IDs were invented.
- Duplicate company_id rows were merged into one record (tsla: 2 rows -> 1);
  the highest severity_ordinal was used.
- Mapping: severity_ordinal 0 -> 0 days, 1 -> 2 days, 2 -> 5 days (example rules).
- label_source = synthetic_simulation for every row.
