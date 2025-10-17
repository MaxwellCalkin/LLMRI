import { memo, useMemo } from 'react'
import { scaleLinear } from 'd3-scale'
import type { AggregatedContribution } from '../utils/activationSelectors'
import type { TokenMetadata } from '../types/api'

interface AttentionContributionChartProps {
  contributions: AggregatedContribution[]
  tokens: TokenMetadata[]
  selectedToken: number
  onSelectToken?: (position: number) => void
  width?: number
  height?: number
}

const DEFAULT_HEIGHT = 140
const DEFAULT_WIDTH = 600
const MARGIN_X = 24
const MARGIN_TOP = 24
const BASELINE = DEFAULT_HEIGHT - 32

function formatTokenLabel(token: TokenMetadata): string {
  if (token.token === '\n') {
    return '\\n'
  }
  if (token.token.trim() === '') {
    return '[space]'
  }
  return token.token.trim()
}

export const AttentionContributionChart = memo(function AttentionContributionChart({
  contributions,
  tokens,
  selectedToken,
  onSelectToken,
  width = DEFAULT_WIDTH,
  height = DEFAULT_HEIGHT,
}: AttentionContributionChartProps) {
  const usableWidth = Math.max(width, tokens.length * 40)
  const maxWeight = contributions.reduce((max, entry) => Math.max(max, entry.weight), 0.0001)

  const xScale = useMemo(
    () =>
      scaleLinear()
        .domain([0, Math.max(tokens.length - 1, 1)])
        .range([MARGIN_X, usableWidth - MARGIN_X]),
    [tokens.length, usableWidth],
  )

  const baselineY = BASELINE
  const selectedX = xScale(selectedToken)

  return (
    <svg
      className="attention-chart"
      width="100%"
      height={height}
      viewBox={`0 0 ${usableWidth} ${height}`}
    >
      <line
        x1={MARGIN_X / 2}
        y1={baselineY}
        x2={usableWidth - MARGIN_X / 2}
        y2={baselineY}
        stroke="#cbd5f5"
        strokeWidth={1}
        strokeDasharray="4 4"
      />
      {tokens.map((token, idx) => {
        const x = xScale(idx)
        const isSelected = idx === selectedToken
        return (
          <g key={idx} transform={`translate(${x}, ${baselineY})`}>
            <circle
              r={isSelected ? 8 : 6}
              fill={isSelected ? '#6366f1' : '#94a3b8'}
              stroke={isSelected ? '#4338ca' : 'none'}
              strokeWidth={isSelected ? 2 : 0}
            />
            <text
              y={20}
              textAnchor="middle"
              fontSize="10"
              fill={isSelected ? '#312e81' : '#475569'}
            >
              {formatTokenLabel(token)}
            </text>
          </g>
        )
      })}
      {contributions.map((contribution) => {
        const targetX = xScale(contribution.target_position)
        const intensity = contribution.weight / maxWeight
        const strokeWidth = 2 + intensity * 8
        const controlY = MARGIN_TOP + (1 - intensity) * 40
        const path = `
          M ${targetX} ${baselineY}
          C ${targetX} ${controlY},
            ${selectedX} ${controlY},
            ${selectedX} ${baselineY}
        `
        return (
          <g key={contribution.target_position} className="attention-arc">
            <path
              d={path}
              fill="none"
              stroke="rgba(14, 165, 233, 0.7)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              onClick={() => onSelectToken?.(contribution.target_position)}
            />
            <text
              x={(targetX + selectedX) / 2}
              y={controlY - 6}
              textAnchor="middle"
              fontSize="10"
              fill="#0f172a"
            >
              {contribution.weight.toFixed(3)}
            </text>
          </g>
        )
      })}
    </svg>
  )
})
