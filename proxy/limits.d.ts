export interface UsageRequest {
  get(name: string): string | undefined
  ip?: string
  socket?: { remoteAddress?: string }
}

export function clientUsageKey(req: UsageRequest): string
export function clientNetworkKey(req: UsageRequest): string
