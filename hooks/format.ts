export const WARN_AT = 75
export const ALARM_AT = 90

/** The names a person knows the windows by. */
export function label(kind: string): string {
  const names: Record<string, string> = { five_hour: '5-hour', seven_day: 'Week', spend_limit: 'Spend' }

  return names[kind] ?? kind.replaceAll('_', ' ')
}

export function color(percent: number): 'suggestion' | 'warning' | 'error' {
  return percent >= ALARM_AT ? 'error' : percent >= WARN_AT ? 'warning' : 'suggestion'
}

/** `3d 4h`, `2h 10m` or `45s`: the two largest units, and never zero. */
export function duration(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return seconds % 60 && minutes < 10 ? `${minutes}m ${seconds % 60}s` : `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`
  return hours % 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h` : `${hours / 24}d`
}

/** Null when there is no reset time, or it has passed. */
export function untilReset(resetsAt: string | undefined, now: number): string | null {
  const left = resetsAt === undefined ? NaN : Date.parse(resetsAt) - now

  return left > 0 ? duration(left) : null
}
