# AtmoGraph – Week 2 Testing Report

## Overview
Testing was carried out to check the Neo4j backend integration and the updated interactive frontend.

## Backend Testing
- Verified the total number of Company nodes.
- Checked the SUPPLIES_TO relationships.
- Verified the Disruption nodes.
- Checked the HAS_DISRUPTION relationships.
- Confirmed that affected companies received the `under_review` risk status.

## Frontend Testing
- Checked whether company nodes load correctly.
- Verified red nodes for companies under review.
- Verified blue nodes for normal companies.
- Tested company selection and displayed disruption details.
- Confirmed that disruption type, impact, event date and verification status appear correctly.

## Testing Results
- 382 Company nodes
- 556 SUPPLIES_TO relationships
- 8 Disruption nodes
- 14 HAS_DISRUPTION relationships

The updated frontend was tested successfully, and company risk information appeared correctly.

## Overall Outcome
Week 2 successfully connected NLP-generated disruption information with the Neo4j supply-chain graph and interactive frontend.

**Note:** Disruption records are sample data marked `needs_review` and are not independently verified real-world events.
