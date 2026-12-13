import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import TimelineSlider from './TimelineSlider'
import { getLinkScenarioStyle, getNodeScenarioStyle } from './scenarioUtils'
import usePredictionSocket from './hooks/usePredictionSocket'

// FastAPI backend. Override with VITE_API_URL in frontend/.env if needed.
const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
const PREDICTIONS_URL = `${API_BASE_URL}/predictions`

const normalize = value =>
  String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

// Fetch predictions from the backend. Never throws: returns { ok, ... }.
async function fetchPredictions() {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)

  try {
    const response = await fetch(PREDICTIONS_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    let body = null
    try {
      body = await response.json()
    } catch {
      // body is not JSON
    }

    if (!response.ok) {
      const detail = body?.detail
      const reason =
        typeof detail === 'string'
          ? detail
          : [detail?.message, detail?.error].filter(Boolean).join(' ')
      throw new Error(
        `The backend answered with HTTP ${response.status}.` +
          (reason ? ` ${reason}` : '')
      )
    }

    if (!body || !Array.isArray(body.predictions)) {
      throw new Error(
        'The backend response did not contain a "predictions" list.'
      )
    }

    return { ok: true, body }
  } catch (err) {
    let message = err.message
    if (err.name === 'AbortError') {
      message = 'The backend did not respond within 15 seconds.'
    } else if (err instanceof TypeError) {
      message =
        `Could not reach the backend at ${PREDICTIONS_URL}. ` +
        'Check that it is running, and that its CORS settings allow this page.'
    }
    return { ok: false, message }
  } finally {
    clearTimeout(timer)
  }
}

// Match API predictions to companies by company_id AND company_name
// (never by row order). Anything that does not match both is left unmatched.
function matchPredictions(nodes, records) {
  const byId = new Map()
  const duplicateIds = new Set()

  records.forEach(record => {
    const key = normalize(record.company_id)
    if (!key) return
    if (byId.has(key)) duplicateIds.add(key)
    else byId.set(key, record)
  })

  const matches = new Map()
  const mismatched = []
  const unmatched = []

  nodes.forEach(node => {
    const key = normalize(node.id)
    const record = byId.get(key)

    if (!record || duplicateIds.has(key)) {
      unmatched.push(node.name)
    } else if (normalize(record.company_name) !== normalize(node.name)) {
      mismatched.push(
        `${node.id}: "${node.name}" vs API "${record.company_name}"`
      )
    } else {
      matches.set(node.id, record)
    }
  })

  return { matches, mismatched, unmatched }
}

function App() {
  const svgRef = useRef(null)
  const { status: websocketStatus, latestUpdate: websocketUpdate, error: websocketError } = usePredictionSocket()

  const [stats, setStats] = useState({
    companies: 0,
    relationships: 0,
    atRisk: 0,
  })

  const [selected, setSelected] = useState(null)
  const [timelineDays, setTimelineDays] = useState(30)
  const scenarioUpdateRef = useRef(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  // Prediction API status
  const [apiError, setApiError] = useState('')
  const [apiNotice, setApiNotice] = useState('')
  const [apiDisclaimer, setApiDisclaimer] = useState('')

  useEffect(() => {
    scenarioUpdateRef.current?.(timelineDays)
  }, [timelineDays])

  useEffect(() => {
    let simulation

    async function loadGraph() {
      try {
        const [nodesData, linksData, riskData, apiResult] =
          await Promise.all([
            d3.csv('/nodes.csv'),
            d3.csv('/links.csv'),
            d3.csv('/company_risk_data.csv'),
            fetchPredictions(),
          ])

        // Match disruption records with companies
        const riskByCompanyId = d3.group(
          riskData,
          d => d.Company_ID?.trim().toLowerCase()
        )

        const baseNodes = nodesData.filter(d => d.id && d.name)

        // Match API predictions with companies (company_id + company_name)
        let matches = new Map()

        if (apiResult.ok) {
          const result = matchPredictions(
            baseNodes,
            apiResult.body.predictions
          )
          matches = result.matches

          setApiDisclaimer(apiResult.body.disclaimer || '')

          if (matches.size !== baseNodes.length) {
            console.warn('Prediction matching problems', result)
            setApiNotice(
              `Predictions matched for ${matches.size} of ${baseNodes.length} companies. ` +
                `${result.unmatched.length} had no matching company_id, ` +
                `${result.mismatched.length} had an ID match but a different name ` +
                '(these were not used).'
            )
          }
        } else {
          setApiError(apiResult.message)
        }

        // Prepare company nodes
        const nodes = baseNodes.map(d => {
            const companyId = d.id.trim().toLowerCase()

            const disruptions =
              riskByCompanyId.get(companyId) || []

            const prediction = matches.get(d.id)

            const rawDelay = prediction
              ? Number(prediction.predicted_delay_days)
              : null

            const predictedDelayDays = Number.isFinite(rawDelay)
              ? rawDelay
              : null

            return {
              ...d,
              disruptions,
              prediction,
              predictedDelayDays,

              riskStatus: disruptions.some(
                item => item.Risk_Status === 'under_review'
              )
                ? 'under_review'
                : 'normal',
            }
          })

        const nodeIds = new Set(nodes.map(d => d.id))

        // Prepare supply relationships
        const links = linksData
          .filter(
            d => nodeIds.has(d.source) && nodeIds.has(d.target)
          )
          .map(d => ({ ...d }))

        // Count companies with predicted delays of 2 days or more
        const atRiskCount = nodes.filter(
          d =>
            d.predictedDelayDays !== null &&
            Number.isFinite(d.predictedDelayDays) &&
            d.predictedDelayDays >= 2
        ).length

        setStats({
          companies: nodes.length,
          relationships: links.length,
          atRisk: apiResult.ok ? atRiskCount : null,
        })

        const width = 1100
        const height = 650

        const svg = d3.select(svgRef.current)

        svg.selectAll('*').remove()

        svg.attr('viewBox', `0 0 ${width} ${height}`)

        const container = svg.append('g')

        // Zoom functionality
        svg.call(
          d3.zoom()
            .scaleExtent([0.2, 4])
            .on('zoom', event => {
              container.attr('transform', event.transform)
            })
        )

        // Draw supply relationships
        const link = container
          .append('g')
          .selectAll('line')
          .data(links)
          .join('line')
          .attr('stroke', '#52647a')
          .attr('stroke-opacity', 0.45)
          .attr('stroke-width', 1.2)

        // Draw company nodes
        const node = container
          .append('g')
          .selectAll('circle')
          .data(nodes)
          .join('circle')
          .attr('r', 6)
          .attr('fill', d => {
            if (d.riskStatus === 'under_review') {
              return '#ef4444'
            }

            if (
              d.predictedDelayDays !== null &&
              Number.isFinite(d.predictedDelayDays)
            ) {
              if (d.predictedDelayDays >= 2) {
                return '#f97316'
              }

              if (d.predictedDelayDays > 0) {
                return '#facc15'
              }
            }

            return '#38bdf8'
          })
          .attr('stroke', '#e0f2fe')
          .attr('stroke-width', 1)
          .style('cursor', 'pointer')
          .on('click', (event, d) => {
            event.stopPropagation()
            setSelected(d)
          })

        node.append('title').text(d => {
          const delay =
            d.predictedDelayDays !== null &&
            Number.isFinite(d.predictedDelayDays)
              ? `${d.predictedDelayDays.toFixed(2)} predicted delay days`
              : 'No GNN prediction available'

          return `${d.name} - ${delay}`
        })

        // The selected horizon changes visual scenario emphasis only.
        // It does not recalculate or time-index the experimental GNN output.
        const delayById = new Map(
          nodes.map(d => [d.id, d.predictedDelayDays]),
        )
        const applyScenario = days => {
          node
            .attr('r', d =>
              getNodeScenarioStyle(d.predictedDelayDays, days).radius,
            )
            .attr('stroke-width', d =>
              getNodeScenarioStyle(d.predictedDelayDays, days).strokeWidth,
            )

          link
            .attr('stroke-opacity', d =>
              getLinkScenarioStyle(d.source, d.target, delayById, days).opacity,
            )
            .attr('stroke-width', d =>
              getLinkScenarioStyle(d.source, d.target, delayById, days).width,
            )
        }
        scenarioUpdateRef.current = applyScenario
        applyScenario(timelineDays)

        // Network simulation
        simulation = d3.forceSimulation(nodes)
          .force(
            'link',
            d3.forceLink(links)
              .id(d => d.id)
              .distance(65)
              .strength(0.25)
          )
          .force('charge', d3.forceManyBody().strength(-100))
          .force(
            'center',
            d3.forceCenter(width / 2, height / 2)
          )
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

        setError(
          'Could not load graph data. Please check your CSV files in the public folder.'
        )

        setLoading(false)
      }
    }

    loadGraph()

    return () => {
      if (simulation) simulation.stop()
      scenarioUpdateRef.current = null
    }
  }, [])

  // Apply prediction snapshots received through the WebSocket to the existing graph.
  useEffect(() => {
    if (!websocketUpdate?.predictions || loading || !svgRef.current) return

    const circles = d3.select(svgRef.current).selectAll('circle')
    const graphNodes = circles.data()
    if (!graphNodes.length) return

    const result = matchPredictions(graphNodes, websocketUpdate.predictions)
    graphNodes.forEach(node => {
      const prediction = result.matches.get(node.id)
      node.prediction = prediction || null
      const value = prediction ? Number(prediction.predicted_delay_days) : NaN
      node.predictedDelayDays = Number.isFinite(value) ? value : null
    })

    circles.attr('fill', d => {
      if (d.riskStatus === 'under_review') return '#ef4444'
      if (d.predictedDelayDays !== null && Number.isFinite(d.predictedDelayDays)) {
        if (d.predictedDelayDays >= 2) return '#f97316'
        if (d.predictedDelayDays > 0) return '#facc15'
      }
      return '#38bdf8'
    })

    circles.select('title').text(d => {
      const delay = d.predictedDelayDays !== null && Number.isFinite(d.predictedDelayDays)
        ? `${d.predictedDelayDays.toFixed(2)} predicted delay days`
        : 'No GNN prediction available'
      return `${d.name} - ${delay}`
    })

    const atRisk = graphNodes.filter(d =>
      d.predictedDelayDays !== null &&
      Number.isFinite(d.predictedDelayDays) &&
      d.predictedDelayDays >= 2
    ).length
    setStats(previous => ({ ...previous, atRisk }))
    setApiDisclaimer('Experimental prediction based on simulated labels; not a verified real-world forecast.')
    setApiError('')

    setSelected(previous => {
      if (!previous) return previous
      return graphNodes.find(node => node.id === previous.id) || previous
    })
  }, [websocketUpdate, loading])

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#0b1220',
        color: '#e5edf7',
        padding: '28px',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <header style={{ marginBottom: '28px' }}>
        <div
          style={{
            color: '#38bdf8',
            fontSize: '13px',
            letterSpacing: '3px',
          }}
        >
          SUPPLY CHAIN INTELLIGENCE
        </div>

        <h1 style={{ fontSize: '34px', margin: '10px 0' }}>
          ATMOGRAPH
        </h1>

        <p style={{ color: '#94a3b8', margin: 0 }}>
          Global Supply Chain Network Explorer
        </p>
      </header>

      {/* Dashboard statistics */}
      <section
        style={{
          display: 'flex',
          gap: '18px',
          flexWrap: 'wrap',
          marginBottom: '24px',
        }}
      >
        <StatCard
          title="COMPANIES"
          value={stats.companies}
        />

        <StatCard
          title="SUPPLY RELATIONSHIPS"
          value={stats.relationships}
        />

        <StatCard
          title="HIGHER PREDICTED DELAYS"
          value={stats.atRisk ?? 'N/A'}
        />

        <StatCard
          title="NETWORK STATUS"
          value={
            loading
              ? 'Loading'
              : error
                ? 'Error'
                : apiError
                  ? 'API Error'
                  : 'Connected'
          }
        />
      </section>

      {/* Network visualization */}
      <section
        style={{
          background: '#111c2e',
          border: '1px solid #26364c',
          borderRadius: '14px',
          padding: '20px',
        }}
      >
        <h2 style={{ fontSize: '18px', marginTop: 0 }}>
          Global Supply Chain Network
        </h2>

        <p style={{ color: '#94a3b8', fontSize: '13px' }}>
          Each circle represents a company. Lines represent supply
          relationships. Scroll to zoom and drag to explore the network.
        </p>

        <p style={{ color: '#94a3b8', fontSize: '12px' }}>
          Live prediction stream: <strong>{websocketStatus}</strong>
          {websocketError ? ` — ${websocketError}` : ''}
        </p>

        <TimelineSlider value={timelineDays} onChange={setTimelineDays} />
        <p style={{ color: '#fbbf24', fontSize: '12px', margin: '-8px 0 15px' }}>
          Scenario visualization only: changing the horizon adjusts visual
          emphasis; it does not represent a verified 30/60/90-day forecast.
        </p>

        {/* Prediction API status */}
        {apiError && (
          <div
            style={{
              padding: '12px 14px',
              marginBottom: '15px',
              background: '#2a1215',
              border: '1px solid #f87171',
              borderRadius: '8px',
              color: '#fca5a5',
              fontSize: '13px',
            }}
          >
            <strong>Predictions unavailable.</strong> {apiError} The
            supply chain graph is still shown, but without predicted
            delays. Start the backend and refresh this page.
          </div>
        )}

        {apiNotice && (
          <div
            style={{
              padding: '12px 14px',
              marginBottom: '15px',
              background: '#2a2110',
              border: '1px solid #fbbf24',
              borderRadius: '8px',
              color: '#fcd34d',
              fontSize: '13px',
            }}
          >
            {apiNotice}
          </div>
        )}

        {!apiError && (
          <p
            style={{
              color: '#fbbf24',
              fontSize: '12px',
              margin: '0 0 15px',
            }}
          >
            {apiDisclaimer ||
              'Predicted delays are experimental, based on simulated labels, and are not verified real-world forecasts.'}
          </p>
        )}

        {/* Prediction legend */}
        <div
          style={{
            display: 'flex',
            gap: '20px',
            flexWrap: 'wrap',
            marginBottom: '15px',
            fontSize: '12px',
          }}
        >
          <span>🔵 Normal / lower predicted delay</span>
          <span>🟡 Some predicted delay</span>
          <span>🟠 Higher predicted delay (2+ days)</span>
          <span>🔴 Disruption under review</span>
        </div>

        {loading && <p>Loading network data...</p>}

        {error && (
          <p style={{ color: '#f87171' }}>
            {error}
          </p>
        )}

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

      {/* Selected company details */}
      {selected && (
        <section
          style={{
            marginTop: '20px',
            padding: '18px',
            background: '#111c2e',
            border: '1px solid #38bdf8',
            borderRadius: '12px',
          }}
        >
          <h3 style={{ marginTop: 0 }}>
            Company Details
          </h3>

          <p>
            <strong>Name:</strong> {selected.name}
          </p>

          <p>
            <strong>Company ID:</strong> {selected.id}
          </p>

          <p>
            <strong>Risk Status:</strong>{' '}
            {selected.disruptions?.length
              ? selected.disruptions[0].Risk_Status
              : 'No disruption information available'}
          </p>

          <h4>GNN Predicted Delay</h4>

          {selected.predictedDelayDays !== null &&
          Number.isFinite(selected.predictedDelayDays) ? (
            <>
              <p>
                <strong>Predicted Delay:</strong>{' '}
                {selected.predictedDelayDays.toFixed(2)} days
              </p>

              <p>
                <strong>Prediction Status:</strong>{' '}
                Experimental (trained on simulated labels)
              </p>

              {selected.prediction?.has_simulated_label && (
                <p style={{ color: '#94a3b8', fontSize: '13px' }}>
                  This company is one of the few with a simulated
                  training label ({selected.prediction.simulated_label_days}{' '}
                  days), so its prediction is not an independent test.
                </p>
              )}

              <p style={{ color: '#fbbf24', fontSize: '12px' }}>
                Experimental prediction based on simulated labels.
                Not a verified real-world delay forecast.
              </p>
            </>
          ) : (
            <p>
              {apiError
                ? 'Predictions are unavailable because the backend API could not be reached.'
                : 'No GNN prediction available for this company.'}
            </p>
          )}

          <h4>Disruption Information</h4>

          {selected.disruptions?.length > 0 ? (
            selected.disruptions.map((item, index) => (
              <div
                key={item.Disruption_ID || index}
                style={{
                  padding: '12px',
                  marginBottom: '12px',
                  background: '#0d1728',
                  borderRadius: '8px',
                  border: '1px solid #26364c',
                }}
              >
                <h4>Disruption Record {index + 1}</h4>

                <p>
                  <strong>Disruption Type:</strong>{' '}
                  {item.Disruption_Type}
                </p>

                <p>
                  <strong>Impact:</strong> {item.Impact}
                </p>

                <p>
                  <strong>Event Date:</strong> {item.Event_Date}
                </p>

                <p>
                  <strong>Verification Status:</strong>{' '}
                  {item.Verification_Status}
                </p>
              </div>
            ))
          ) : (
            <p>No disruption information available.</p>
          )}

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

      <footer
        style={{
          marginTop: '25px',
          color: '#64748b',
          fontSize: '12px',
          textAlign: 'center',
        }}
      >
        ATMOGRAPH | Supply Chain Ripple Effect Predictor
      </footer>
    </main>
  )
}

function StatCard({ title, value }) {
  return (
    <div
      style={{
        flex: '1',
        minWidth: '180px',
        padding: '20px',
        background: '#111c2e',
        border: '1px solid #26364c',
        borderRadius: '12px',
      }}
    >
      <div style={{ color: '#94a3b8', fontSize: '12px' }}>
        {title}
      </div>

      <div
        style={{
          fontSize: '28px',
          fontWeight: 'bold',
          marginTop: '10px',
        }}
      >
        {value}
      </div>
    </div>
  )
}

export default App