# AtmoGraph – Supply Chain Ripple Effect Predictor

Frontend dashboard that shows a supply chain network of 382 companies and 556 supplier–customer relationships. Built with React (Vite) and D3.js. Scroll to zoom and drag to explore the graph.

## Run locally

Requires [Node.js](https://nodejs.org/).

```bash
npm install
npm run dev
```

Then open http://localhost:5173/ in your browser. If that port is busy, Vite prints a different one in the terminal; use that.

The page only works while `npm run dev` is running.

## Graph data

The graph data files are in `public/`: `nodes.csv` and `links.csv`.

## Week 2 – Backend Integration and Risk Analysis

### Overview
Week 2 focused on integrating disruption information into the existing AtmoGraph supply-chain network using Neo4j.

### Backend Updates
- Created Disruption nodes to store disruption information.
- Connected companies with disruption events using `HAS_DISRUPTION` relationships.
- Added disruption type, impact, event date and verification status.
- Updated affected companies with an `under_review` risk status.
- Created Cypher queries for data verification and analysis.

### Graph Statistics
- Company nodes: 382
- Supply-chain relationships: 556
- Disruption nodes: 8
- Disruption relationships: 14

### Project Workflow
1. NLP processing extracts disruption information from news data.
2. Neo4j integrates the extracted information into the supply-chain graph.
3. The frontend displays company relationships and disruption risk information.

### Cypher Files
- `supply_chain_graph.cypher`
- `neo4j domain analysis query.cypher`
- `Data Verification.cypher`
- `NLP Disruption Integration.cypher`

### Outcome
The supply-chain graph now includes disruption information and company risk statuses, supporting interactive risk visualization through the frontend.

**Note:** Disruption records are sample data marked `needs_review` and should not be treated as independently verified real-world events.
