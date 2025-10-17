import { useEffect } from 'react'
import { useModelList } from './hooks/useModelList'
import { healthcheck } from './api/client'
import { useVisualizerStore } from './state/visualizerStore'
import { PromptForm } from './components/PromptForm'
import { VisualizationGrid } from './components/VisualizationGrid'
import { ResponseDebugger } from './components/ResponseDebugger'
import { ActivationDetailPanel } from './components/ActivationDetailPanel'
import { Activation3DScene } from './components/Activation3DScene'
import { Activation3DControls } from './components/Activation3DControls'
import { LoadingOverlay } from './components/LoadingOverlay'
import './App.css'

export default function App() {
  const { data: modelData, isLoading, isError, error, refetch } = useModelList()

  const setModels = useVisualizerStore((state) => state.setModels)
  const isBackendHealthy = useVisualizerStore((state) => state.isBackendHealthy)
  const setBackendHealthy = useVisualizerStore((state) => state.setBackendHealthy)
  const isVisualizing = useVisualizerStore((state) => state.isVisualizing)

  useEffect(() => {
    if (modelData) {
      setModels(modelData)
    }
  }, [modelData, setModels])

  useEffect(() => {
    healthcheck().then(setBackendHealthy)
  }, [setBackendHealthy])

  const runHealthCheck = () => {
    healthcheck().then(setBackendHealthy)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <header className="sidebar-header">
          <h1>TransformerLens Circuit Visualizer</h1>
          <p className="tagline">
            Inspect transformer circuits token-by-token with captured activations.
          </p>
          <StatusBanner
            isLoading={isLoading}
            isError={isError}
            error={error}
            healthy={isBackendHealthy}
            onRetryModels={refetch}
            onRetryHealth={runHealthCheck}
          />
        </header>
        <PromptForm />
      </aside>
      <main className="main-content">
        <div className={`main-primary ${isVisualizing ? 'is-loading' : ''}`}>
          {isVisualizing && <LoadingOverlay />}
          <Activation3DControls />
          <Activation3DScene />
          <VisualizationGrid />
          <ResponseDebugger />
        </div>
        <ActivationDetailPanel />
      </main>
    </div>
  )
}

interface StatusBannerProps {
  isLoading: boolean
  isError: boolean
  error: unknown
  healthy: boolean | null
  onRetryModels: () => void
  onRetryHealth: () => void
}

function StatusBanner({
  isLoading,
  isError,
  error,
  healthy,
  onRetryModels,
  onRetryHealth,
}: StatusBannerProps) {
  if (isLoading) {
    return <div className="status-banner status-banner--info">Loading models...</div>
  }
  if (isError) {
    return (
      <div className="status-banner status-banner--error">
        Failed to load models: {(error as Error)?.message ?? 'Unknown error'}
        <button className="status-retry" type="button" onClick={onRetryModels}>
          Retry
        </button>
      </div>
    )
  }
  if (healthy === false) {
    return (
      <div className="status-banner status-banner--error">
        Backend is unreachable. Start the FastAPI server and refresh.
        <button className="status-retry" type="button" onClick={onRetryHealth}>
          Retry health check
        </button>
      </div>
    )
  }
  if (healthy === true) {
    return <div className="status-banner status-banner--ok">Backend connected.</div>
  }
  return null
}
