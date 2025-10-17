import { create } from 'zustand'
import type {
  ModelMetadata,
  SupportedModelsResponse,
  VisualizeRequestPayload,
  VisualizeResponsePayload,
} from '../types/api'

type ModelOptions = SupportedModelsResponse

export type ActivationComponent = 'mlp'

export interface ActivationSelection {
  layerIndex: number
  tokenPosition: number
  component: ActivationComponent
  headIndex?: number
}

interface VisualizerState {
  models: ModelOptions
  setModels: (models: ModelOptions) => void

  selectedModel: string
  setSelectedModel: (model: string) => void

  prompt: string
  setPrompt: (prompt: string) => void

  maxNewTokens: number
  setMaxNewTokens: (value: number) => void

  captureAttention: boolean
  toggleCaptureAttention: () => void

  captureMlp: boolean
  toggleCaptureMlp: () => void

  mlpTopK: number
  setMlpTopK: (value: number) => void

  attentionTopK: number | null
  setAttentionTopK: (value: number | null) => void

  includeFullMlp: boolean
  toggleIncludeFullMlp: () => void

  temperature: number
  setTemperature: (value: number) => void

  lastResponse: VisualizeResponsePayload | null
  setLastResponse: (response: VisualizeResponsePayload) => void

  isBackendHealthy: boolean | null
  setBackendHealthy: (healthy: boolean) => void

  isVisualizing: boolean
  setIsVisualizing: (value: boolean) => void

  selectedActivation: ActivationSelection | null
  setSelectedActivation: (selection: ActivationSelection | null) => void

  focusTokenIndex: number | null
  setFocusTokenIndex: (value: number | null) => void

  focusLayerIndex: number | null
  setFocusLayerIndex: (value: number | null) => void

  focusRadius: number
  setFocusRadius: (value: number) => void

  isAutoScanning: boolean
  toggleAutoScanning: () => void
}

export const useVisualizerStore = create<VisualizerState>((set) => ({
  models: {},
  setModels: (models) => set({ models }),

  selectedModel: 'gpt2-small',
  setSelectedModel: (model) => set({ selectedModel: model }),

  prompt: '',
  setPrompt: (prompt) => set({ prompt }),

  maxNewTokens: 32,
  setMaxNewTokens: (value) => set({ maxNewTokens: value }),

  captureAttention: true,
  toggleCaptureAttention: () =>
    set((state) => ({ captureAttention: !state.captureAttention })),

  captureMlp: true,
  toggleCaptureMlp: () => set((state) => ({ captureMlp: !state.captureMlp })),

  mlpTopK: 10,
  setMlpTopK: (value) => set({ mlpTopK: value }),

  attentionTopK: 10,
  setAttentionTopK: (value) => set({ attentionTopK: value }),

  includeFullMlp: false,
  toggleIncludeFullMlp: () =>
    set((state) => ({ includeFullMlp: !state.includeFullMlp })),

  temperature: 0,
  setTemperature: (value) => set({ temperature: value }),

  lastResponse: null,
  setLastResponse: (response) => set({ lastResponse: response }),

  isBackendHealthy: null,
  setBackendHealthy: (healthy) => set({ isBackendHealthy: healthy }),

  isVisualizing: false,
  setIsVisualizing: (value) => set({ isVisualizing: value }),

  selectedActivation: null,
  setSelectedActivation: (selection) => set({ selectedActivation: selection }),

  focusTokenIndex: null,
  setFocusTokenIndex: (value) => set({ focusTokenIndex: value }),

  focusLayerIndex: null,
  setFocusLayerIndex: (value) => set({ focusLayerIndex: value }),

  focusRadius: 2,
  setFocusRadius: (value) => set({ focusRadius: value }),

  isAutoScanning: false,
  toggleAutoScanning: () =>
    set((state) => ({
      isAutoScanning: !state.isAutoScanning,
    })),
}))

export const selectModels = (state: VisualizerState): ModelOptions => state.models
export const selectModelMetadata = (model: string) => (state: VisualizerState): ModelMetadata | undefined =>
  state.models[model]
export const selectLastResponse = (state: VisualizerState): VisualizeResponsePayload | null =>
  state.lastResponse
export const selectActivation = (state: VisualizerState): ActivationSelection | null =>
  state.selectedActivation
export const selectIsVisualizing = (state: VisualizerState): boolean => state.isVisualizing

export const buildRequestPayload = (state: VisualizerState): VisualizeRequestPayload => ({
  model_name: state.selectedModel,
  prompt: state.prompt,
  max_new_tokens: state.maxNewTokens,
  capture_attention: state.captureAttention,
  capture_mlp: state.captureMlp,
  mlp_top_k: state.mlpTopK,
  include_full_mlp: state.includeFullMlp,
  attention_top_k: state.attentionTopK,
  temperature: state.temperature,
})
