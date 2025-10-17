const COLOR_START = '#0f172a'
const COLOR_MID = '#2563eb'
const COLOR_END = '#f59e0b'

function mixColors(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA)
  const [r2, g2, b2] = hexToRgb(hexB)
  const r = Math.round(r1 + (r2 - r1) * t)
  const g = Math.round(g1 + (g2 - g1) * t)
  const b = Math.round(b1 + (b2 - b1) * t)
  return `rgb(${r}, ${g}, ${b})`
}

function hexToRgb(hex: string): [number, number, number] {
  const sanitized = hex.replace('#', '')
  const bigint = parseInt(sanitized, 16)
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255
  return [r, g, b]
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function activationColorScale(t: number): string {
  if (t <= 0.5) {
    const localT = t / 0.5
    return mixColors(COLOR_START, COLOR_MID, localT)
  }
  const localT = (t - 0.5) / 0.5
  return mixColors(COLOR_MID, COLOR_END, localT)
}

