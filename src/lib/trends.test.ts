import { afterEach, describe, expect, it, vi } from 'vitest'
import { daysBetween, getTechMovers } from './trends'

const movers = (from: string | null, to: string | null) =>
  new Response(
    JSON.stringify({
      kind: 'tech',
      days: 30,
      from,
      to,
      up: [{ key: 'React', from: 20, to: 30, change: 10 }],
      down: [{ key: 'Angular', from: 30, to: 20, change: -10 }],
    }),
  )

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('daysBetween', () => {
  it('counts whole days, across month ends', () => {
    expect(daysBetween('2026-11-25', '2026-12-09')).toBe(14)
  })
})

describe('getTechMovers', () => {
  it('returns the movers once there are at least 14 days of data', async () => {
    const fetchMock = vi.fn().mockResolvedValue(movers('2026-11-01', '2026-11-28'))
    vi.stubGlobal('fetch', fetchMock)

    const result = await getTechMovers('https://api.test')

    expect(result).toEqual({
      from: '2026-11-01',
      to: '2026-11-28',
      up: [{ key: 'React', from: 20, to: 30, change: 10 }],
      down: [{ key: 'Angular', from: 30, to: 20, change: -10 }],
    })
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.test/api/trends/movers?kind=tech&days=30&limit=5')
    expect(options.next).toEqual({ revalidate: 86400 })
  })

  it.each([
    ['only a few days of data', movers('2026-11-25', '2026-11-28')],
    ['a single day', movers(null, null)],
    ['an API error', new Response('{"error":"Internal server error"}', { status: 500 })],
  ])('returns null for %s', async (_, response) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))

    expect(await getTechMovers('https://api.test')).toBeNull()
  })

  it('returns null when the API cannot be reached', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')))

    expect(await getTechMovers('https://api.test')).toBeNull()
  })
})
