import type {
  AttentionTarget,
  HeadAttentionContribution,
  LayerAttentionContribution,
  TokenAttentionContribution,
  TokenPredictionTopK,
  TopNeuronActivations,
  VisualizeResponsePayload,
} from '../types/api'

export function findMlpActivations(
  response: VisualizeResponsePayload,
  layerIndex: number,
  tokenPosition: number,
): TopNeuronActivations | undefined {
  return response.mlp_top_activations?.find(
    (entry) => entry.layer_index === layerIndex && entry.token_position === tokenPosition,
  )
}

export function findTokenPredictions(
  response: VisualizeResponsePayload,
  tokenPosition: number,
): TokenPredictionTopK | undefined {
  return response.token_top_predictions.find(
    (entry) => entry.token_position === tokenPosition,
  )
}

export function findLayerAttention(
  response: VisualizeResponsePayload,
  layerIndex: number,
): LayerAttentionContribution | undefined {
  return response.attention_top_contributions_by_layer?.find(
    (entry) => entry.layer_index === layerIndex,
  )
}

export interface AggregatedContribution {
  target_position: number
  weight: number
  heads: number[]
}

export function aggregateAttentionContributions(
  layerContribution: LayerAttentionContribution | undefined,
  tokenPosition: number,
  topN = 10,
): AggregatedContribution[] {
  if (!layerContribution) {
    return []
  }

  const contributionMap = new Map<number, AggregatedContribution>()

  layerContribution.heads.forEach((head: HeadAttentionContribution) => {
    head.token_contributions.forEach((tokenContribution: TokenAttentionContribution) => {
      if (tokenContribution.token_position !== tokenPosition) {
        return
      }
      tokenContribution.targets.forEach((target: AttentionTarget) => {
        const existing = contributionMap.get(target.target_position)
        if (existing) {
          existing.weight += target.weight
          if (!existing.heads.includes(head.head_index)) {
            existing.heads.push(head.head_index)
          }
        } else {
          contributionMap.set(target.target_position, {
            target_position: target.target_position,
            weight: target.weight,
            heads: [head.head_index],
          })
        }
      })
    })
  })

  return Array.from(contributionMap.values())
    .sort((a, b) => b.weight - a.weight)
    .slice(0, topN)
}
