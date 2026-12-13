import { useEffect, useState } from 'react'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
const DEFAULT_WS_URL = API_BASE_URL.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')
const WS_URL = import.meta.env.VITE_WS_URL || `${DEFAULT_WS_URL}/ws/predictions`

/** Connect to the FastAPI prediction stream and reconnect after interruptions. */
export default function usePredictionSocket() {
  const [status, setStatus] = useState('connecting')
  const [latestUpdate, setLatestUpdate] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let socket
    let retryTimer
    let retryDelay = 1000
    let stopped = false

    const connect = () => {
      if (stopped) return
      setStatus('connecting')
      socket = new WebSocket(WS_URL)

      socket.onopen = () => {
        retryDelay = 1000
        setStatus('connected')
        setError('')
      }

      socket.onmessage = event => {
        try {
          const message = JSON.parse(event.data)
          if (message.type === 'prediction_update') {
            setLatestUpdate(message)
            setError('')
          } else if (message.type === 'error') {
            setError(message.message || 'Prediction stream reported an error.')
          }
        } catch {
          setError('Received an invalid message from the prediction WebSocket.')
        }
      }

      socket.onerror = () => {
        setError('WebSocket connection failed. Retrying…')
      }

      socket.onclose = () => {
        if (stopped) return
        setStatus('reconnecting')
        retryTimer = window.setTimeout(connect, retryDelay)
        retryDelay = Math.min(retryDelay * 2, 15000)
      }
    }

    connect()
    return () => {
      stopped = true
      window.clearTimeout(retryTimer)
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close()
    }
  }, [])

  return { status, latestUpdate, error }
}
