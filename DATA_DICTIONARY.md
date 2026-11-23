# AtmoGraph – Data Dictionary

## Overview
This document explains the columns used in the company risk dataset exported from the Neo4j database.

## Dataset: company_risk_data.csv

| Column | Description |
|---|---|
| Company_ID | Unique ID of the company. |
| Company_Name | Name of the company. |
| Risk_Status | Current risk status of the company. |
| Disruption_Type | Type of disruption associated with the company. |
| Impact | Description of the possible disruption impact. |
| Event_Date | Date associated with the disruption event. |
| Disruption_ID | Unique ID of the disruption event. |
| Verification_Status | Status indicating whether the information needs review. |

## Purpose
This dataset connects company information with disruption details. It is used by the React frontend to display company risk statuses and related disruption information.

## Data Flow
NLP Pipeline → Neo4j Database → Company Risk Dataset → Interactive Frontend

## Note
The disruption records are sample data marked `needs_review` and are not independently verified real-world events.
