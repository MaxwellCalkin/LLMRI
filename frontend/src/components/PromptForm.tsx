import type { FormEvent } from 'react'
import { useMemo, useState } from 'react'
import { useVisualize } from '../hooks/useVisualize'
import {
  buildRequestPayload,
  useVisualizerStore,
} from '../state/visualizerStore'

function formatModelLabel(modelName: string, nLayers?: number, nHeads?: number): string {
  if (nLayers === undefined || nHeads === undefined) {
    return modelName
  }
  return `${modelName} (${nLayers} layers, ${nHeads} heads)`
}

export function PromptForm() {
  const [formError, setFormError] = useState<string | null>(null)

  const store = useVisualizerStore()

  const {
    models,
    selectedModel,
    setSelectedModel,
    prompt,
    setPrompt,
    maxNewTokens,
    setMaxNewTokens,
    captureAttention,
    toggleCaptureAttention,
    captureMlp,
    toggleCaptureMlp,
    mlpTopK,
    setMlpTopK,
    attentionTopK,
    setAttentionTopK,
    includeFullMlp,
    toggleIncludeFullMlp,
    temperature,
    setTemperature,
    setLastResponse,
    setSelectedActivation,
    setIsVisualizing,
  } = store

  const visualizeMutation = useVisualize({
    onMutate: () => {
      setIsVisualizing(true)
      setFormError(null)
    },
    onSuccess: (data) => {
      setLastResponse(data)
      const layerCount = models[selectedModel]?.n_layers
      const fallbackLayer =
        data.mlp_top_activations && data.mlp_top_activations.length > 0
          ? data.mlp_top_activations[data.mlp_top_activations.length - 1].layer_index
          : 0
      const defaultLayer =
        layerCount && layerCount > 0 ? layerCount - 1 : fallbackLayer
      const defaultToken = Math.max(0, data.tokens.length - 1)
      setSelectedActivation({
        layerIndex: defaultLayer,
        tokenPosition: defaultToken,
        component: 'mlp',
      })
      console.groupCollapsed('Visualizer response')
      console.dir(data)
      console.groupEnd()
    },
    onError: (error) => {
      console.error('Visualization request failed', error)
    },
    onSettled: () => {
      setIsVisualizing(false)
    },
  })

  const mutationError = visualizeMutation.error as Error | null

  const availableModelNames = useMemo(() => Object.keys(models).sort(), [models])

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!prompt.trim()) {
      setFormError('Please enter a prompt.')
      return
    }
    setFormError(null)
    const payload = buildRequestPayload(useVisualizerStore.getState())
    setSelectedActivation(null)
    visualizeMutation.mutate(payload)
  }

  const requestInFlight = visualizeMutation.isPending

  return (
    <form className="prompt-form" onSubmit={onSubmit}>
      <div className="form-field">
        <label htmlFor="model-select">Model</label>
        <select
          id="model-select"
          value={selectedModel}
          onChange={(event) => setSelectedModel(event.target.value)}
        >
          {availableModelNames.map((name) => (
            <option key={name} value={name}>
              {formatModelLabel(name, models[name]?.n_layers, models[name]?.n_heads)}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label htmlFor="prompt">Prompt</label>
        <textarea
          id="prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          rows={6}
          placeholder="Type a prompt to inspect the transformer activations..."
        />
      </div>

      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="max-new-tokens">Max new tokens</label>
          <input
            id="max-new-tokens"
            type="number"
            min={0}
            max={128}
            value={maxNewTokens}
            onChange={(event) => setMaxNewTokens(Number(event.target.value))}
          />
        </div>
        <div className="form-field">
          <label htmlFor="temperature">Temperature</label>
          <input
            id="temperature"
            type="number"
            min={0}
            max={2}
            step={0.1}
            value={temperature}
            onChange={(event) => setTemperature(Number(event.target.value))}
          />
        </div>
        <div className="form-field">
          <label htmlFor="mlp-top-k">MLP top-k</label>
          <input
            id="mlp-top-k"
            type="number"
            min={1}
            max={256}
            value={mlpTopK}
            onChange={(event) => setMlpTopK(Number(event.target.value))}
          />
        </div>
        <div className="form-field">
          <label htmlFor="attention-top-k">Attention top-k</label>
          <input
            id="attention-top-k"
            type="number"
            min={1}
            max={64}
            value={attentionTopK ?? ''}
            placeholder="All"
            onChange={(event) => {
              const raw = event.target.value
              setAttentionTopK(raw === '' ? null : Number(raw))
            }}
          />
        </div>
      </div>

      <div className="form-toggles">
        <label className="toggle">
          <input
            type="checkbox"
            checked={captureAttention}
            onChange={toggleCaptureAttention}
          />
          Capture attention patterns
        </label>
        <label className="toggle">
          <input type="checkbox" checked={captureMlp} onChange={toggleCaptureMlp} />
          Capture MLP activations
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={includeFullMlp}
            onChange={toggleIncludeFullMlp}
          />
          Include full MLP vectors
        </label>
      </div>

      {formError && <p className="form-error">{formError}</p>}
      {mutationError && <p className="form-error">{mutationError.message}</p>}

      <button type="submit" className="submit-button" disabled={requestInFlight}>
        {requestInFlight ? 'Running...' : 'Generate & Visualize'}
      </button>
    </form>
  )
}
