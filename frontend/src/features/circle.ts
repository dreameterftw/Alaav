import type { PlanStatus } from '../types'

export interface SharedPlanItem {
  id: string
  status: PlanStatus
}

function isPlanStatus(value: unknown): value is PlanStatus {
  return value === 'to_do' ||
    value === 'documents_ready' ||
    value === 'applied' ||
    value === 'received'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function encodePlan(items: SharedPlanItem[]): string {
  if (items.length > 30) throw new Error('A shared plan can contain at most 30 items.')
  const json = JSON.stringify(items.map(({ id, status }) => ({ id, status })))
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

export function decodePlan(token: string): SharedPlanItem[] | null {
  if (!token || token.length > 16_384 || !/^[A-Za-z0-9_-]+$/.test(token)) return null
  try {
    const base64 = token.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes))
    if (!Array.isArray(parsed) || parsed.length > 30) return null
    return parsed.flatMap((item): SharedPlanItem[] => {
      if (
        !isRecord(item) ||
        typeof item.id !== 'string' ||
        item.id.length === 0 ||
        item.id.length > 80 ||
        !isPlanStatus(item.status)
      ) {
        return []
      }
      return [{ id: item.id, status: item.status }]
    })
  } catch {
    return null
  }
}
