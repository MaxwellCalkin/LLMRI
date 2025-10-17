import { memo, useMemo } from 'react'
import { scaleLinear } from 'd3-scale'
import { activationColorScale, clamp } from '../utils/color'

interface ActivationSparkmapProps {
  values?: number[]
  maxValue: number
  width?: number
  height?: number
}

export const ActivationSparkmap = memo(function ActivationSparkmap({
  values,
  maxValue,
  width = 84,
  height = 36,
}: ActivationSparkmapProps) {
  const safeValues = values && values.length > 0 ? values : [0]
  const scale = useMemo(() => {
    const domainMax = maxValue > 0 ? maxValue : 1
    return scaleLinear().domain([0, domainMax]).range([0, 1])
  }, [maxValue])

  const barWidth = width / safeValues.length

  return (
    <svg
      className="sparkmap"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Top neuron activation sparkmap"
    >
      {safeValues.map((value, index) => {
        const normalized = clamp(scale(Math.abs(value)), 0, 1)
        const barHeight = normalized * height
        const x = index * barWidth
        const y = height - barHeight
        return (
          <rect
            key={index}
            x={x}
            y={y}
            width={Math.max(barWidth - 2, 1)}
            height={barHeight}
            rx={2}
            ry={2}
            fill={activationColorScale(normalized)}
          />
        )
      })}
    </svg>
  )
})
