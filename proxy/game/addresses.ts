import type { Request, Response } from 'express'
import { clientNetworkKey, clientUsageKey } from '../limits.js'

const HOUR = 60 * 60_000

// What one address may do. A family is one address, and so is a school.
export interface AddressLimits {
  // Rooms opened in an hour.
  rooms: number
  // Codes that led nowhere in an hour, so nobody finds a stranger's game by trying them all.
  misses: number
  // The same for a whole IPv6 /48. Higher, since it may also be many homes of one provider.
  networkMisses: number
  // Names and texts sent in an hour, each of which the AI reads.
  texts: number
  // Streams open at the same time. nginx allows more connections than this, so that a phone at
  // the limit can still send.
  streams: number
}

type Hourly = Exclude<keyof AddressLimits, 'streams'>

export function createAddresses(limits: AddressLimits = { rooms: 40, misses: 60, networkMisses: 600, texts: 600, streams: 80 }, now: () => number = Date.now) {
  const seen = new Map<string, Record<Hourly | 'until', number>>()
  const streams = new Map<string, number>()
  let swept = now()

  function hourOf(key: string) {
    const at = now()
    if (at - swept > 60_000) {
      swept = at
      for (const [key, one] of seen) if (one.until <= at) seen.delete(key)
    }
    let one = seen.get(key)
    if (!one || one.until <= at) seen.set(key, one = { until: at + HOUR, rooms: 0, misses: 0, networkMisses: 0, texts: 0 })
    return one
  }

  return {
    // An IPv6 home is one address here, whichever of its own it uses.
    name: (req: Request) => clientUsageKey(req),
    network: (req: Request) => clientNetworkKey(req),
    spent: (what: Hourly, name: string) => hourOf(name)[what] >= limits[what],
    count(what: Hourly, name: string) { hourOf(name)[what]++ },
    // Counts the stream until it closes; false when there are too many.
    stream(req: Request, res: Response): boolean {
      const key = clientUsageKey(req)
      const open = streams.get(key) ?? 0
      if (open >= limits.streams) return false
      streams.set(key, open + 1)
      res.on('close', () => {
        const left = (streams.get(key) ?? 1) - 1
        if (left > 0) streams.set(key, left)
        else streams.delete(key)
      })
      return true
    },
  }
}

export type Addresses = ReturnType<typeof createAddresses>
