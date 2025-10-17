import { Fragment, useMemo } from 'react'
import { aggregateAttentionContributions, findLayerAttention } from '../utils/activationSelectors'
import { useVisualizerStore } from '../state/visualizerStore'
import { ActivationSparkmap } from './ActivationSparkmap'
import type { TokenMetadata, TopNeuronActivations } from '../types/api'

function deriveLayersFromResponse(
  activations: TopNeuronActivations[] | null | undefined,
): number[] {
  if (!activations || activations.length === 0) {
    return []
  }
  const unique = new Set<number>()
  activations.forEach((entry) => unique.add(entry.layer_index))
  return Array.from(unique.values()).sort((a, b) => a - b)
}

function formatTokenLabel(token: TokenMetadata): string {
  const base =
    token.token === '\n' ? '\\n' : token.token.trim() !== '' ? token.token.trim() : '[space]'
  return token.source === 'prompt' ? base : `${base}*`
}

export function VisualizationGrid() {
  const store = useVisualizerStore()
  const response = store.lastResponse
  const selectedModel = store.selectedModel
  const modelMetadata = store.models[selectedModel]
  const selectedActivation = store.selectedActivation
  const setSelectedActivation = store.setSelectedActivation
  const isVisualizing = store.isVisualizing
  const mlpTopActivations = response?.mlp_top_activations

  const layers = useMemo(() => {
    if (!response) {
      return []
    }
    if (modelMetadata) {
      return Array.from({ length: modelMetadata.n_layers }, (_, index) => index)
    }
    return deriveLayersFromResponse(response.mlp_top_activations)
  }, [response, modelMetadata])

  const highlightedTokens = useMemo(() => {
    if (!response || !selectedActivation) {
      return new Map<number, number>()
    }
    const layerData = findLayerAttention(response, selectedActivation.layerIndex)
    const contributions = aggregateAttentionContributions(
      layerData,
      selectedActivation.tokenPosition,
      10,
    )
    return new Map(contributions.map((entry) => [entry.target_position, entry.weight]))
  }, [response, selectedActivation])

  const tokens = response?.tokens ?? []
  const activationMap = useMemo(() => {
    const map = new Map<string, TopNeuronActivations>()
    mlpTopActivations?.forEach((entry) => {
      map.set(`${entry.layer_index}-${entry.token_position}`, entry)
    })
    return map
  }, [mlpTopActivations])

  const globalMaxActivation = useMemo(() => {
    if (!mlpTopActivations || mlpTopActivations.length === 0) {
      return 1
    }
    return mlpTopActivations.reduce((max, entry) => {
      const entryMax = Math.max(...entry.top_values.map((value) => Math.abs(value)))
      return Math.max(max, entryMax)
    }, 0.0001)
  }, [mlpTopActivations])

  if (!response) {
    return (
      <div className="visualization-placeholder">
        <p>
          {isVisualizing
            ? 'Computing circuit activations...'
            : 'Run a prompt to populate the MRI grid.'}
        </p>
      </div>
    )
  }

  return (
    <section className="visualization-grid">
      <header className="grid-header">
        <h2>Transformer MRI</h2>
        <p>
          Showing top activations per layer/token cell. Prompt tokens are unmarked; generated
          tokens include an asterisk.
        </p>
      </header>
      <div
        className="grid-container"
        style={{ gridTemplateColumns: `160px repeat(${tokens.length}, minmax(80px, 1fr))` }}
      >
        <div className="grid-cell grid-cell--header">Layer v / Token -&gt;</div>
        {tokens.map((token) => {
          const isSelected = selectedActivation?.tokenPosition === token.position
          const isContributor = highlightedTokens.has(token.position)
          const classNames = ['grid-cell', 'grid-cell--token']
          if (isSelected) classNames.push('is-selected')
          if (isContributor) classNames.push('is-highlighted')
          return (
            <div key={token.position} className={classNames.join(' ')}>
              <span>{formatTokenLabel(token)}</span>
              <small>ID {token.token_id}</small>
            </div>
          )
        })}
        {layers.map((layer) => (
          <Fragment key={layer}>
            <div className="grid-cell grid-cell--layer-label">
              Layer {layer}
              {modelMetadata?.n_heads !== undefined && (
                <small>{modelMetadata.n_heads} heads</small>
              )}
            </div>
            {tokens.map((token) => (
              <button
                key={`${layer}-${token.position}`}
                type="button"
                className={[
                  'grid-cell',
                  'grid-cell--activation',
                  selectedActivation &&
                  selectedActivation.layerIndex === layer &&
                  selectedActivation.tokenPosition === token.position
                    ? 'is-selected'
                    : '',
                  highlightedTokens.has(token.position) ? 'is-highlighted' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() =>
                  setSelectedActivation({
                    layerIndex: layer,
                    tokenPosition: token.position,
                    component: 'mlp',
                  })
                }
              >
                <div className="activation-cell">
                  <ActivationSparkmap
                    values={activationMap.get(`${layer}-${token.position}`)?.top_values}
                    maxValue={globalMaxActivation}
                  />
                  <span className="activation-value">
                    {(() => {
                      const entry = activationMap.get(`${layer}-${token.position}`)
                      if (!entry || entry.top_values.length === 0) {
                        return '--'
                      }
                      return entry.top_values[0].toFixed(2)
                    })()}
                  </span>
                </div>
              </button>
            ))}
          </Fragment>
        ))}
      </div>
    </section>
  )
}
