import { useCallback, useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import { activationColorScale, clamp } from '../utils/color'
import { useVisualizerStore } from '../state/visualizerStore'
import type { TopNeuronActivations, TokenMetadata } from '../types/api'

const LAYER_SPACING = 2.8
const TOKEN_SPACING = 1.6
const BASE_COLUMN_SIZE = 0.6
const HEIGHT_SCALE = 2.4
const MIN_BAR_HEIGHT = 0.04

interface ActivationCell {
  layerIndex: number
  token: TokenMetadata | undefined
  activation: TopNeuronActivations
  peak: number
}

interface ActivationColumnProps {
  cell: ActivationCell
  globalPeak: number
  isSelected: boolean
  focusWeight: number
  onSelect: (layerIndex: number, tokenPosition: number) => void
}

function formatToken(token: TokenMetadata | undefined): string {
  if (!token) return ''
  if (token.token === '\n') return '\n'
  if (token.token.trim() === '') return 'space'
  return token.token.trim()
}

function formatActivationValue(value: number): string {
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  return value.toFixed(3)
}

function ActivationColumn({ cell, globalPeak, isSelected, focusWeight, onSelect }: ActivationColumnProps) {
  const [hovered, setHovered] = useState(false)

  const { activation, peak } = cell
  const normalized = globalPeak > 0 ? peak / globalPeak : 0
  const columnHeight = Math.max(normalized * HEIGHT_SCALE, MIN_BAR_HEIGHT)
  const color = activationColorScale(normalized)
  const baseScale = 1 + focusWeight * 0.25
  const selectionBoost = isSelected ? 0.25 : hovered ? 0.08 : 0
  const scaleFactor = baseScale + selectionBoost
  const columnOpacity = clamp(0.12 + focusWeight * 0.88, 0.12, 1)
  const emissiveBoost = clamp(0.5 + focusWeight * 1.2, 0.6, 2.6)

  const neuronBars = useMemo(() => {
    if (!activation.top_values.length) {
      return []
    }
    const localMax = Math.max(...activation.top_values.map((value) => Math.abs(value)))
    return activation.top_values.map((rawValue, index) => {
      const magnitude = Math.abs(rawValue)
      const heat = localMax > 0 ? magnitude / localMax : 0
      const height = Math.max(heat * HEIGHT_SCALE * 0.8, MIN_BAR_HEIGHT)
      const offset = (index - (activation.top_values.length - 1) / 2) * (BASE_COLUMN_SIZE * 0.45)
      return {
        height,
        heat,
        offset,
      }
    })
  }, [activation.top_values])

  const handlePointerOver = useCallback(() => {
    setHovered(true)
    document.body.style.cursor = 'pointer'
  }, [])

  const handlePointerOut = useCallback(() => {
    setHovered(false)
    document.body.style.cursor = 'default'
  }, [])

  return (
    <group
      position={[
        cell.layerIndex * LAYER_SPACING,
        0,
        (cell.activation.token_position ?? 0) * TOKEN_SPACING,
      ]}
    >
      <mesh
        position={[0, columnHeight / 2, 0]}
        scale={[scaleFactor, 1, scaleFactor]}
        onClick={() => onSelect(cell.layerIndex, cell.activation.token_position)}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <boxGeometry args={[BASE_COLUMN_SIZE, columnHeight, BASE_COLUMN_SIZE]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={clamp(normalized * 2.4 * emissiveBoost, 0.2, 3.8)}
          transparent={columnOpacity < 0.99}
          opacity={columnOpacity}
          metalness={0.1}
          roughness={0.35}
        />
      </mesh>

      {neuronBars.map((bar, idx) => (
        <mesh
          key={idx}
          position={[bar.offset, bar.height / 2, BASE_COLUMN_SIZE * 0.55]}
          scale={[1, 1, 1]}
        >
          <boxGeometry args={[BASE_COLUMN_SIZE * 0.25, bar.height, BASE_COLUMN_SIZE * 0.25]} />
          <meshStandardMaterial
            color={activationColorScale(bar.heat)}
            emissive={activationColorScale(clamp(bar.heat * 1.1, 0, 1))}
            emissiveIntensity={clamp(bar.heat * 3 * (0.7 + focusWeight * 0.8), 0.2, 4)}
            transparent
            opacity={clamp(0.25 + focusWeight * 0.75, 0.2, 1)}
            roughness={0.25}
          />
        </mesh>
      ))}

      <Html
        position={[0, columnHeight + 0.2, 0]}
        center
        className="activation-3d-label"
        transform
        distanceFactor={8}
      >
        <div style={{ opacity: clamp(0.35 + focusWeight * 0.65, 0.35, 1) }}>
          <strong>L{cell.layerIndex}</strong> · <span>{formatToken(cell.token)}</span>
        </div>
      </Html>
    </group>
  )
}

export function Activation3DScene() {
  const lastResponse = useVisualizerStore((state) => state.lastResponse)
  const selectedActivation = useVisualizerStore((state) => state.selectedActivation)
  const setSelectedActivation = useVisualizerStore((state) => state.setSelectedActivation)
  const isVisualizing = useVisualizerStore((state) => state.isVisualizing)
  const focusTokenIndex = useVisualizerStore((state) => state.focusTokenIndex)
  const setFocusTokenIndex = useVisualizerStore((state) => state.setFocusTokenIndex)
  const focusLayerIndex = useVisualizerStore((state) => state.focusLayerIndex)
  const setFocusLayerIndex = useVisualizerStore((state) => state.setFocusLayerIndex)
  const focusRadius = useVisualizerStore((state) => state.focusRadius)
  const isAutoScanning = useVisualizerStore((state) => state.isAutoScanning)

  const tokens = lastResponse?.tokens ?? []
  const activations = lastResponse?.mlp_top_activations ?? []

  const cells = useMemo<ActivationCell[]>(() => {
    if (!activations.length) {
      return []
    }
    return activations.map((entry) => ({
      layerIndex: entry.layer_index,
      token: tokens[entry.token_position],
      activation: entry,
      peak: Math.max(...entry.top_values.map((value) => Math.abs(value)), MIN_BAR_HEIGHT),
    }))
  }, [activations, tokens])

  const globalPeak = useMemo(() => {
    return cells.reduce((max, cell) => Math.max(max, cell.peak), 0)
  }, [cells])

  const effectiveFocusToken =
    focusTokenIndex ?? selectedActivation?.tokenPosition ?? null
  const effectiveFocusLayer =
    focusLayerIndex ?? selectedActivation?.layerIndex ?? null
  const focusSigma = Math.max(focusRadius, 0.35)

  const focusWeightFor = useCallback(
    (cell: ActivationCell) => {
      if (effectiveFocusToken === null && effectiveFocusLayer === null) {
        return 1
      }
      const tokenDelta =
        effectiveFocusToken === null
          ? 0
          : Math.abs(cell.activation.token_position - effectiveFocusToken)
      const layerDelta =
        effectiveFocusLayer === null ? 0 : Math.abs(cell.layerIndex - effectiveFocusLayer)
      const distance = Math.sqrt(tokenDelta ** 2 + layerDelta ** 2)
      const gaussian = Math.exp(-(distance ** 2) / (2 * focusSigma ** 2))
      return clamp(gaussian, 0, 1)
    },
    [effectiveFocusToken, effectiveFocusLayer, focusSigma],
  )

  const focusTokenSummary = useMemo(() => {
    if (effectiveFocusToken === null) {
      return null
    }
    const focusToken = tokens[effectiveFocusToken]
    const topLayers = cells
      .filter((cell) => cell.activation.token_position === effectiveFocusToken)
      .sort((a, b) => b.peak - a.peak)
      .slice(0, 5)
    const average =
      topLayers.length > 0
        ? topLayers.reduce((sum, cell) => sum + cell.peak, 0) / topLayers.length
        : 0
    return { token: focusToken, topLayers, average }
  }, [cells, tokens, effectiveFocusToken])

  useEffect(() => {
    if (!isAutoScanning || tokens.length === 0) {
      return
    }
    const interval = window.setInterval(() => {
      const state = useVisualizerStore.getState()
      const tokenCount = tokens.length
      const current =
        state.focusTokenIndex ?? state.selectedActivation?.tokenPosition ?? 0
      const next = (current + 1) % tokenCount
      state.setFocusTokenIndex(next)
      const targetLayer =
        state.focusLayerIndex ?? state.selectedActivation?.layerIndex ?? 0
      state.setSelectedActivation({
        layerIndex: targetLayer,
        tokenPosition: next,
        component: 'mlp',
      })
    }, 1500)
    return () => window.clearInterval(interval)
  }, [isAutoScanning, tokens.length])

  const handleSelect = useCallback(
    (layerIndex: number, tokenPosition: number) => {
      setSelectedActivation({
        layerIndex,
        tokenPosition,
        component: 'mlp',
      })
      setFocusLayerIndex(layerIndex)
      setFocusTokenIndex(tokenPosition)
    },
    [setSelectedActivation, setFocusLayerIndex, setFocusTokenIndex],
  )

  if (!lastResponse) {
    return (
      <section className="visualization-3d">
        <header className="visualization-3d__header">
          <h2>3D Circuit Heatmap</h2>
          <p>Run a visualization to light up activation patterns in 3D space.</p>
        </header>
        <div className="visualization-3d__placeholder">
          {isVisualizing ? 'Capturing activations...' : 'Awaiting activation data.'}
        </div>
      </section>
    )
  }

  return (
    <section className="visualization-3d">
      <header className="visualization-3d__header">
        <h2>3D Circuit Heatmap</h2>
        <p>
          Layers extend along the x-axis, tokens along the z-axis. Columns glow hotter as neurons
          fire more strongly.
        </p>
      </header>
      <div className="visualization-3d__canvas">
        <Canvas camera={{ position: [10, 8, 10], fov: 45 }} shadows>
          <color attach="background" args={['#0b1120']} />
          <ambientLight intensity={0.4} />
          <directionalLight position={[10, 12, 8]} intensity={0.85} castShadow />
          <pointLight position={[-8, 10, -8]} intensity={0.35} />
          <gridHelper args={[40, 20, '#1f2937', '#0f172a']} position={[0, 0, 0]} />
          <group position={[0, 0.05, 0]}>
            {cells.map((cell) => (
              <ActivationColumn
                key={`${cell.layerIndex}-${cell.activation.token_position}`}
                cell={cell}
                globalPeak={globalPeak}
                focusWeight={focusWeightFor(cell)}
                isSelected={
                  !!(
                    selectedActivation &&
                    selectedActivation.layerIndex === cell.layerIndex &&
                    selectedActivation.tokenPosition === cell.activation.token_position
                  )
                }
                onSelect={handleSelect}
              />
            ))}
          </group>
          <OrbitControls enablePan enableDamping dampingFactor={0.08} />
        </Canvas>
      </div>
      <footer className="visualization-3d__summary">
        <div className="summary-headline">
          <span>
            <strong>Focus token:</strong>{' '}
            {focusTokenSummary?.token
              ? `'${formatToken(focusTokenSummary.token)}' (#{
                  effectiveFocusToken ?? 0
                })`
              : 'Whole sequence'}
          </span>
          {isAutoScanning && <span className="summary-tag">Auto scanning</span>}
        </div>
        {focusTokenSummary && focusTokenSummary.topLayers.length > 0 ? (
          <ul>
            {focusTokenSummary.topLayers.map((cell) => (
              <li key={`${cell.layerIndex}-${cell.activation.token_position}`}>
                <span className="summary-layer">L{cell.layerIndex}</span>
                <span className="summary-activation">
                  {formatActivationValue(cell.peak)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>No strong activations captured at this slice.</p>
        )}
        {focusTokenSummary && (
          <div className="summary-meta">
            Average peak across slice: {formatActivationValue(focusTokenSummary.average)}
          </div>
        )}
      </footer>
    </section>
  )
}
