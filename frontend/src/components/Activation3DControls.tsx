import { useMemo } from 'react'
import { useVisualizerStore } from '../state/visualizerStore'

export function Activation3DControls() {
  const lastResponse = useVisualizerStore((state) => state.lastResponse)
  const models = useVisualizerStore((state) => state.models)
  const selectedModel = useVisualizerStore((state) => state.selectedModel)
  const selectedActivation = useVisualizerStore((state) => state.selectedActivation)

  const focusTokenIndex = useVisualizerStore((state) => state.focusTokenIndex)
  const setFocusTokenIndex = useVisualizerStore((state) => state.setFocusTokenIndex)

  const focusLayerIndex = useVisualizerStore((state) => state.focusLayerIndex)
  const setFocusLayerIndex = useVisualizerStore((state) => state.setFocusLayerIndex)

  const focusRadius = useVisualizerStore((state) => state.focusRadius)
  const setFocusRadius = useVisualizerStore((state) => state.setFocusRadius)

  const isAutoScanning = useVisualizerStore((state) => state.isAutoScanning)
  const toggleAutoScanning = useVisualizerStore((state) => state.toggleAutoScanning)

  const setSelectedActivation = useVisualizerStore((state) => state.setSelectedActivation)

  const tokens = lastResponse?.tokens ?? []
  const modelMetadata = models[selectedModel]
  const totalLayers = modelMetadata?.n_layers ?? new Set(
    lastResponse?.mlp_top_activations?.map((entry) => entry.layer_index) ?? [],
  ).size

  const resolvedTokenIndex = focusTokenIndex ?? selectedActivation?.tokenPosition ?? 0
  const resolvedLayerIndex = focusLayerIndex ?? selectedActivation?.layerIndex ?? 0

  const tokenOptions = useMemo(() => tokens.map((token) => token.token), [tokens])

  const handleTokenChange = (value: number) => {
    setFocusTokenIndex(value)
    setSelectedActivation({
      layerIndex: resolvedLayerIndex,
      tokenPosition: value,
      component: 'mlp',
    })
  }

  const handleLayerChange = (value: number) => {
    setFocusLayerIndex(value)
    setSelectedActivation({
      layerIndex: value,
      tokenPosition: resolvedTokenIndex,
      component: 'mlp',
    })
  }

  const handleRadiusChange = (value: number) => {
    setFocusRadius(value)
  }

  if (!lastResponse) {
    return null
  }

  return (
    <section className="visualization-3d-controls">
      <div className="control-group">
        <label htmlFor="token-slider">
          Focus token <span>{tokens[resolvedTokenIndex]?.token ?? '--'}</span>
        </label>
        <input
          id="token-slider"
          type="range"
          min={0}
          max={Math.max(tokens.length - 1, 0)}
          step={1}
          value={resolvedTokenIndex}
          onChange={(event) => handleTokenChange(Number(event.target.value))}
        />
        <div className="control-ticks">
          {tokenOptions.slice(0, 12).map((label, index) => (
            <span key={index}>{label}</span>
          ))}
          {tokens.length > 12 && <span>...</span>}
        </div>
      </div>

      <div className="control-group">
        <label htmlFor="layer-slider">
          Focus layer <span>L{resolvedLayerIndex}</span>
        </label>
        <input
          id="layer-slider"
          type="range"
          min={0}
          max={Math.max(totalLayers - 1, 0)}
          step={1}
          value={resolvedLayerIndex}
          onChange={(event) => handleLayerChange(Number(event.target.value))}
        />
      </div>

      <div className="control-group">
        <label htmlFor="radius-slider">
          Slice thickness <span>{focusRadius.toFixed(1)} cells</span>
        </label>
        <input
          id="radius-slider"
          type="range"
          min={0.5}
          max={6}
          step={0.5}
          value={focusRadius}
          onChange={(event) => handleRadiusChange(Number(event.target.value))}
        />
      </div>

      <div className="control-actions">
        <button
          type="button"
          className={isAutoScanning ? 'is-active' : ''}
          onClick={toggleAutoScanning}
        >
          {isAutoScanning ? 'Pause scan' : 'Auto scan'}
        </button>
        <button
          type="button"
          onClick={() => {
            const layer = selectedActivation?.layerIndex ?? 0
            const token = selectedActivation?.tokenPosition ?? 0
            setFocusLayerIndex(layer)
            setFocusTokenIndex(token)
          }}
        >
          Sync to selection
        </button>
        <button
          type="button"
          onClick={() => {
            setFocusLayerIndex(null)
            setFocusTokenIndex(null)
            setFocusRadius(2)
          }}
        >
          Reset view
        </button>
      </div>
    </section>
  )
}

