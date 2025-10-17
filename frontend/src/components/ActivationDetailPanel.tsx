import { useMemo } from 'react'
import {
  useVisualizerStore,
} from '../state/visualizerStore'
import { AttentionContributionChart } from './AttentionContributionChart'
import {
  aggregateAttentionContributions,
  findLayerAttention,
  findMlpActivations,
  findTokenPredictions,
} from '../utils/activationSelectors'

export function ActivationDetailPanel() {
  const lastResponse = useVisualizerStore((state) => state.lastResponse)
  const selectedActivation = useVisualizerStore((state) => state.selectedActivation)
  const setSelectedActivation = useVisualizerStore((state) => state.setSelectedActivation)

  const tokens = lastResponse?.tokens ?? []

  const attentionContributions = useMemo(() => {
    if (!lastResponse || !selectedActivation) {
      return []
    }
    const layerData = findLayerAttention(lastResponse, selectedActivation.layerIndex)
    return aggregateAttentionContributions(layerData, selectedActivation.tokenPosition)
  }, [lastResponse, selectedActivation])

  if (!lastResponse) {
    return (
      <section className="detail-panel">
        <header>
          <h3>Inspector</h3>
        </header>
        <p className="placeholder">Run an analysis to unlock detailed activation insights.</p>
      </section>
    )
  }

  if (!selectedActivation) {
    return (
      <section className="detail-panel">
        <header>
          <h3>Inspector</h3>
        </header>
        <p className="placeholder">
          Select a layer/token cell to trace the flow of information through the network.
        </p>
      </section>
    )
  }

  const token = tokens[selectedActivation.tokenPosition]
  const mlpActivations = findMlpActivations(
    lastResponse,
    selectedActivation.layerIndex,
    selectedActivation.tokenPosition,
  )
  const tokenPredictions = findTokenPredictions(lastResponse, selectedActivation.tokenPosition)

  const handleTraceClick = (nextTokenPosition: number) => {
    if (!tokens[nextTokenPosition]) {
      return
    }
    setSelectedActivation({
      layerIndex: selectedActivation.layerIndex,
      tokenPosition: nextTokenPosition,
      component: selectedActivation.component,
    })
  }

  return (
    <section className="detail-panel">
      <header>
        <h3>Inspector</h3>
        <div className="detail-tags">
          <span className="detail-tag">Layer {selectedActivation.layerIndex}</span>
          <span className="detail-tag">
            Token #{selectedActivation.tokenPosition}{' '}
            {token ? `(${token.token})` : ''}
          </span>
        </div>
      </header>

      <section className="detail-section">
        <h4>MLP Highlights</h4>
        {mlpActivations ? (
          <ul className="detail-list">
            {mlpActivations.top_indices.map((index, idx) => (
              <li key={index}>
                <span className="detail-key">Neuron {index}</span>
                <span className="detail-value">{mlpActivations.top_values[idx].toFixed(4)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="placeholder">No MLP activations captured for this cell.</p>
        )}
      </section>

      <section className="detail-section">
        <h4>Attention Contributors</h4>
        {attentionContributions.length > 0 ? (
          <>
            <AttentionContributionChart
              contributions={attentionContributions}
              tokens={tokens}
              selectedToken={selectedActivation.tokenPosition}
              onSelectToken={handleTraceClick}
            />
            <ul className="detail-list">
              {attentionContributions.map((contribution) => {
                const contributingToken = tokens[contribution.target_position]
                return (
                  <li key={contribution.target_position}>
                    <button
                      type="button"
                      className="detail-link"
                      onClick={() => handleTraceClick(contribution.target_position)}
                    >
                      {contributingToken
                        ? `${contributingToken.token} @ ${contribution.target_position}`
                        : `Token ${contribution.target_position}`}
                    </button>
                    <span className="detail-value">{contribution.weight.toFixed(4)}</span>
                    <span className="detail-meta">
                      Heads {contribution.heads.map((head) => `h${head}`).join(', ')}
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <p className="placeholder">
            No top-k attention contributions recorded for this layer/token.
          </p>
        )}
      </section>

      <section className="detail-section">
        <h4>Token Predictions</h4>
        {tokenPredictions ? (
          <ul className="detail-list">
            {tokenPredictions.top_indices.map((index, idx) => (
              <li key={index}>
                <span className="detail-key">Token {index}</span>
                <span className="detail-value">
                  {tokenPredictions.top_values[idx].toFixed(4)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="placeholder">No prediction logits captured.</p>
        )}
      </section>
    </section>
  )
}
