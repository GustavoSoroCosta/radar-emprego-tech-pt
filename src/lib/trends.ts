// Client for the Radar's own API (server/), which stores one snapshot per day.
// Runs on the server only, so visitors never wait for the API to wake up.

const DEFAULT_API_URL = 'https://radar-api-i9wx.onrender.com'
const ONE_DAY = 86400
// Render's free plan sleeps when idle and takes 30-50 s to wake up; past this we give up for today.
const TIMEOUT_MS = 50_000
// With fewer days between the two ends, the "movers" are day-to-day noise, not a trend.
export const MIN_SPAN_DAYS = 14

export interface Mover {
  key: string
  from: number // share on the first day, %
  to: number // share on the last day, %
  change: number // percentage points, positive = more demand
}

export interface Movers {
  from: string // YYYY-MM-DD
  to: string
  up: Mover[]
  down: Mover[]
}

interface MoversResponse {
  from: string | null
  to: string | null
  up: Mover[]
  down: Mover[]
}

/** Whole days between two YYYY-MM-DD dates. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
}

/**
 * Technologies whose share of jobs grew or shrank the most in the last 30 days.
 * Returns null when the API fails or there are not enough days yet, so the page simply leaves the section out.
 */
export async function getTechMovers(baseUrl = process.env.RADAR_API_URL ?? DEFAULT_API_URL): Promise<Movers | null> {
  try {
    const response = await fetch(`${baseUrl}/api/trends/movers?kind=tech&days=30&limit=5`, {
      next: { revalidate: ONE_DAY },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`Radar API returned ${response.status}`)

    const data: MoversResponse = await response.json()
    if (!data.from || !data.to || daysBetween(data.from, data.to) < MIN_SPAN_DAYS) return null

    return { from: data.from, to: data.to, up: data.up, down: data.down }
  } catch (error) {
    console.error('Could not load trends from the Radar API:', error)
    return null
  }
}
