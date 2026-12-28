export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

declare module 'claude-code' {
  interface PluginState {
    glance: {
      limits: Shaped<Limit[]>
      now: number
      isHidden: boolean
      /** The warnings already shown, so that each comes once per window. */
      warned: string[]
    }
  }
}
