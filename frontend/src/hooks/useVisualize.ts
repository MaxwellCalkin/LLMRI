import { useMutation } from '@tanstack/react-query'
import { visualizeModel } from '../api/client'
import type { VisualizeRequestPayload, VisualizeResponsePayload } from '../types/api'

interface VisualizeOptions {
  onSuccess?: (data: VisualizeResponsePayload) => void
  onMutate?: (variables: VisualizeRequestPayload) => void
  onError?: (error: unknown, variables: VisualizeRequestPayload) => void
  onSettled?: (
    data: VisualizeResponsePayload | undefined,
    error: unknown,
    variables: VisualizeRequestPayload,
  ) => void
}

export function useVisualize(options?: VisualizeOptions) {
  return useMutation({
    mutationFn: (payload: VisualizeRequestPayload) => visualizeModel(payload),
    onSuccess: options?.onSuccess,
    onMutate: options?.onMutate,
    onError: options?.onError,
    onSettled: options?.onSettled,
  })
}
