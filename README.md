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
