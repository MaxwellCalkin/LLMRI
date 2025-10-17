import type {
  SupportedModelsResponse,
  VisualizeRequestPayload,
  VisualizeResponsePayload,
} from '../types/api'

const DEFAULT_BASE_URL = 'http://127.0.0.1:8000'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? DEFAULT_BASE_URL

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const message = await response.text()
    throw new Error(message || `Request failed with status ${response.status}`)
  }
  return (await response.json()) as T
}

export async function fetchSupportedModels(): Promise<SupportedModelsResponse> {
  const response = await fetch(`${API_BASE_URL}/models`)
  return handleResponse<SupportedModelsResponse>(response)
}

export async function visualizeModel(
  payload: VisualizeRequestPayload,
): Promise<VisualizeResponsePayload> {
  const response = await fetch(`${API_BASE_URL}/visualize`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  return handleResponse<VisualizeResponsePayload>(response)
}

export async function healthcheck(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/healthz`)
    return response.ok
  } catch (error) {
    console.warn('Healthcheck failed', error)
    return false
  }
}
