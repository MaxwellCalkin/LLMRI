export type TokenSource = 'prompt' | 'generated'

export interface ModelMetadata {
  n_layers: number
  n_heads: number
}

export type SupportedModelsResponse = Record<string, ModelMetadata>

export interface VisualizeRequestPayload {
  model_name: string
  prompt: string
  max_new_tokens: number
  capture_attention: boolean
  capture_mlp: boolean
  mlp_top_k: number
  include_full_mlp: boolean
  attention_top_k: number | null
  temperature: number
}

export interface TokenMetadata {
  position: number
  token_id: number
  token: string
  source: TokenSource
}

export interface TokenPredictionTopK {
  token_position: number
  top_indices: number[]
  top_values: number[]
}

export interface LayerAttentionTopK {
  layer_index: number
  head_index: number
  token_position: number
  target_positions: number[]
  weights: number[]
}

export interface AttentionTarget {
  target_position: number
  weight: number
}

export interface TokenAttentionContribution {
  token_position: number
  targets: AttentionTarget[]
}

export interface HeadAttentionContribution {
  head_index: number
  token_contributions: TokenAttentionContribution[]
}

export interface LayerAttentionContribution {
  layer_index: number
  heads: HeadAttentionContribution[]
}

export interface TopNeuronActivations {
  layer_index: number
  token_position: number
  top_indices: number[]
  top_values: number[]
}

export interface VisualizeResponsePayload {
  model_name: string
  prompt: string
  generated_text: string
  tokens: TokenMetadata[]
  token_top_predictions: TokenPredictionTopK[]
  attention_patterns?: number[][][][] | null
  attention_top_contributions?: LayerAttentionTopK[] | null
  attention_top_contributions_by_layer?: LayerAttentionContribution[] | null
  mlp_top_activations?: TopNeuronActivations[] | null
  mlp_full_activations?: number[][][] | null
}
