import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'

function App() {
  const svgRef = useRef(null)
  const [stats, setStats] = useState({ companies: 0, relationships: 0 })
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let simulation

    async function loadGraph() {
      try {
        const [nodesData, linksData] = await Promise.all([
          d3.csv('/nodes.csv'),
          d3.csv('/links.csv'),
        ])

        const nodes = nodesData
          .filter(d => d.id && d.name)
          .map(d => ({ ...d }))

        const nodeIds = new Set(nodes.map(d => d.id))

        const links = linksData
          .filter(d => nodeIds.has(d.source) && nodeIds.has(d.target))
          .map(d => ({ ...d }))

        setStats({
          companies: nodes.length,
          relationships: links.length,
        })

        const width = 1100
        const height = 650

        const svg = d3.select(svgRef.current)
        svg.selectAll('*').remove()

        svg.attr('viewBox', `0 0 ${width} ${height}`)

        const container = svg.append('g')

        svg.call(
          d3.zoom()
            .scaleExtent([0.2, 4])
            .on('zoom', event => {
              container.attr('transform', event.transform)
            })
        )

        const link = container
          .append('g')
          .selectAll('line')
          .data(links)
          .join('line')
          .attr('stroke', '#52647a')
          .attr('stroke-opacity', 0.45)
          .attr('stroke-width', 1.2)

        const node = container
          .append('g')
          .selectAll('circle')
          .data(nodes)
          .join('circle')
          .attr('r', 6)
          .attr('fill', '#38bdf8')
          .attr('stroke', '#e0f2fe')
          .attr('stroke-width', 1)
          .style('cursor', 'pointer')
          .on('click', (event, d) => {
            event.stopPropagation()
            setSelected(d)
          })

        node.append('title').text(d => d.name)

        simulation = d3.forceSimulation(nodes)
          .force(
            'link',
            d3.forceLink(links)
              .id(d => d.id)
              .distance(65)
              .strength(0.25)
          )
          .force('charge', d3.forceManyBody().strength(-100))
          .force('center', d3.forceCenter(width / 2, height / 2))
          .force('collision', d3.forceCollide(12))
          .on('tick', () => {
            link
              .attr('x1', d => d.source.x)
              .attr('y1', d => d.source.y)
              .attr('x2', d => d.target.x)
              .attr('y2', d => d.target.y)

            node
              .attr('cx', d => d.x)
              .attr('cy', d => d.y)
          })

        setLoading(false)
      } catch (err) {
        console.error(err)
        setError('Could not load graph data. Please check nodes.csv and links.csv.')
        setLoading(false)
      }
    }

    loadGraph()

    return () => {
      if (simulation) simulation.stop()
    }
  }, [])

  return (
    <main style={{
      minHeight: '100vh',
      background: '#0b1220',
      color: '#e5edf7',
      padding: '28px',
      fontFamily: 'Arial, sans-serif',
    }}>
      <header style={{ marginBottom: '28px' }}>
        <div style={{ color: '#38bdf8', fontSize: '13px', letterSpacing: '3px' }}>
          SUPPLY CHAIN INTELLIGENCE
        </div>
        <h1 style={{ fontSize: '34px', margin: '10px 0' }}>
          ATMOGRAPH
        </h1>
        <p style={{ color: '#94a3b8', margin: 0 }}>
          Global Supply Chain Network Explorer
        </p>
      </header>

      <section style={{
        display: 'flex',
        gap: '18px',
        flexWrap: 'wrap',
        marginBottom: '24px',
      }}>
        <StatCard title="COMPANIES" value={stats.companies} />
        <StatCard title="SUPPLY RELATIONSHIPS" value={stats.relationships} />
        <StatCard title="NETWORK STATUS" value={loading ? 'Loading' : error ? 'Error' : 'Connected'} />
      </section>

      <section style={{
        background: '#111c2e',
        border: '1px solid #26364c',
        borderRadius: '14px',
        padding: '20px',
      }}>
        <h2 style={{ fontSize: '18px', marginTop: 0 }}>
          Global Supply Chain Network
        </h2>

        <p style={{ color: '#94a3b8', fontSize: '13px' }}>
          Each circle represents a company. Lines represent supply relationships.
          Scroll to zoom and drag to explore the network.
        </p>

        {loading && <p>Loading network data...</p>}

        {error && <p style={{ color: '#f87171' }}>{error}</p>}

        <svg
          ref={svgRef}
          style={{
            width: '100%',
            minHeight: '450px',
            display: 'block',
            background: '#0d1728',
            borderRadius: '10px',
          }}
        />
      </section>

      {selected && (
        <section style={{
          marginTop: '20px',
          padding: '18px',
          background: '#111c2e',
          border: '1px solid #38bdf8',
          borderRadius: '12px',
        }}>
          <h3 style={{ marginTop: 0 }}>Company Details</h3>
          <p><strong>Name:</strong> {selected.name}</p>
          <p><strong>Company ID:</strong> {selected.id}</p>
          <button
            onClick={() => setSelected(null)}
            style={{
              padding: '8px 16px',
              background: '#38bdf8',
              color: '#0b1220',
              border: 0,
              borderRadius: '6px',
              cursor: 'pointer',
            }}
          >
            Close
          </button>
        </section>
      )}

      <footer style={{
        marginTop: '25px',
        color: '#64748b',
        fontSize: '12px',
        textAlign: 'center',
      }}>
        ATMOGRAPH | Supply Chain Ripple Effect Predictor
      </footer>
    </main>
  )
}

function StatCard({ title, value }) {
  return (
    <div style={{
      flex: '1',
      minWidth: '180px',
      padding: '20px',
      background: '#111c2e',
      border: '1px solid #26364c',
      borderRadius: '12px',
    }}>
      <div style={{ color: '#94a3b8', fontSize: '12px' }}>{title}</div>
      <div style={{ fontSize: '28px', fontWeight: 'bold', marginTop: '10px' }}>
        {value}
      </div>
    </div>
  )
}

export default App