import React from 'react'

const OPTIONS = [30, 60, 90]

/** Accessible horizon selector for an illustrative scenario view. */
export default function TimelineSlider({ value, onChange }) {
  return (
    <section
      aria-label="Scenario timeline"
      style={{
        margin: '18px 0 20px',
        padding: '16px',
        background: '#0d1728',
        border: '1px solid #26364c',
        borderRadius: '10px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '12px',
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: '15px' }}>Scenario timeline</h3>
          <p style={{ margin: '5px 0 0', color: '#94a3b8', fontSize: '12px' }}>
            Select a visualization horizon
          </p>
        </div>
        <strong style={{ color: '#38bdf8', fontSize: '14px' }}>
          {value}-day scenario
        </strong>
      </div>

      <div
        role="group"
        aria-label="Choose scenario horizon"
        style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}
      >
        {OPTIONS.map(days => {
          const active = value === days
          return (
            <button
              key={days}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(days)}
              style={{
                flex: '1 1 90px',
                padding: '10px 14px',
                border: active ? '1px solid #38bdf8' : '1px solid #34465f',
                borderRadius: '8px',
                background: active ? '#12334a' : '#111c2e',
                color: active ? '#7dd3fc' : '#cbd5e1',
                fontWeight: active ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              {days} days
            </button>
          )
        })}
      </div>

      <input
        aria-label="Scenario horizon in days"
        type="range"
        min="30"
        max="90"
        step="30"
        value={value}
        onChange={event => onChange(Number(event.target.value))}
        style={{ width: '100%', margin: '16px 0 0', accentColor: '#38bdf8' }}
      />
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          color: '#94a3b8',
          fontSize: '11px',
        }}
      >
        <span>30 days</span>
        <span>60 days</span>
        <span>90 days</span>
      </div>
    </section>
  )
}
