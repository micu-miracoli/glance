import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { Limit } from '../types'
import { ALARM_AT, WARN_AT, color, duration, label, untilReset } from './format'

const LONG_TURN_MS = 2 * 60_000
const HIDDEN = 'isHidden'
const MUTED = 'isMuted'
const SOUND = '/System/Library/Sounds/Glass.aiff'

const limits = atom({ plugin: 'glance', key: 'limits' } as const, [], { shape: 'limits-1' })
const now = atom({ plugin: 'glance', key: 'now' } as const, 0)
const isHidden = atom({ plugin: 'glance', key: 'isHidden' } as const, false)
const isMuted = atom({ plugin: 'glance', key: 'isMuted' } as const, false)
const warned = atom({ plugin: 'glance', key: 'warned' } as const, [])

/** What the spinner says for each thing a turn does. */
const DOING = {
  requesting: 'Reading',
  thinking: 'Thinking',
  responding: 'Writing',
  'tool-input': 'Preparing',
  'tool-use': 'Working',
} as const

async function tick($: EngineInterface): Promise<void> {
  const time = await $.clock.now()
  await update($, now, () => time)
}

async function remember($: EngineInterface, list: readonly SessionRateLimit[]): Promise<void> {
  const next: Limit[] = list.map(one => ({ ...one }))
  await tick($)
  await update($, limits, () => next)
}

/** One toast per window and level, not one per point. */
async function warn($: EngineInterface, list: readonly SessionRateLimit[]): Promise<void> {
  const time = await $.clock.now()
  for (const one of list) {
    const level = one.percentUsed >= ALARM_AT ? ALARM_AT : one.percentUsed >= WARN_AT ? WARN_AT : 0
    const key = `${one.kind} ${one.resetsAt ?? ''} ${level}`
    if (level === 0 || (await read($, warned)).includes(key)) continue
    await update($, warned, keys => [...keys, key].slice(-20))
    const left = untilReset(one.resetsAt, time)
    const reset = left === null ? '' : `, resets in ${left}`
    $.ui.toast(`${label(one.kind)} limit: ${Math.round(one.percentUsed)}% used${reset}`, { timeoutMs: 8000 })
  }
}

/** Apple's Terminal has no notifications of its own, so macOS is asked then. */
async function notify($: EngineInterface, text: string): Promise<void> {
  const sent = await $.ui.notify(text, { title: 'Claude Code', key: 'turn' })
  if (sent.isSent || sent.reason !== 'no-channel') return
  const script = `display notification "${text}" with title "Claude Code"`
  await $.process.run(['/usr/bin/osascript', '-e', script], { timeoutMs: 5000 })
}

/** Needs no permission, unlike a notification. Only macOS has it. */
async function chime($: EngineInterface): Promise<void> {
  if (await read($, isMuted)) return
  await $.process.run(['/usr/bin/afplay', SOUND], { timeoutMs: 5000 })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'glance',
      description: 'Show or hide your usage limits, or turn the done sound on or off',
      argumentHint: '[sound]',
    })
    const stored = (await $.store.get(HIDDEN)) === true
    await update($, isHidden, () => stored)
    const muted = (await $.store.get(MUTED)) === true
    await update($, isMuted, () => muted)
    await remember($, (await $.session.usage()).rateLimits)
    // Keeps "resets in" true while nothing else happens.
    $.clock.every(60_000, () => void tick($))

    return next(e)
  })

  on('command.run', { command: 'glance' }, async ($, e) => {
    if (e.args.trim() === 'sound') {
      const mute = !(await read($, isMuted))
      await update($, isMuted, () => mute)
      await $.store.set(MUTED, mute)

      return { text: mute ? 'Done sound off.' : 'Done sound on.', isTextDisplayOnly: true }
    }
    const hide = !(await read($, isHidden))
    await update($, isHidden, () => hide)
    await $.store.set(HIDDEN, hide)
    const text = hide ? 'Usage hidden. Run /glance to show it again.' : 'Usage shown above the prompt.'

    return { text, isTextDisplayOnly: true }
  })

  on('session.measure', async ($, e, next) => {
    await remember($, e.rateLimits)
    await warn($, e.rateLimits)

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const isMain = e.agentId === undefined
    if (isMain && !e.isAborted && e.durationMs >= LONG_TURN_MS) {
      const result = e.reason === 'error' ? 'Stopped with an error' : 'Done'
      // Not awaited, so neither holds up the turn, and one can fail alone.
      void chime($).catch(() => undefined)
      void notify($, `${result} after ${duration(e.durationMs)}`).catch(() => undefined)
    }

    return next(e)
  })

  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    // The desktop app already says what each step does.
    if (e.surface !== 'terminal' || e.props.message !== null) return next(e)

    return next({ ...e, props: { ...e.props, word: DOING[e.props.mode] } })
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, limits)
    if (e.props.hasSurvey || list.length === 0 || (await read($, isHidden))) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const time = await read($, now)
    const room = e.props.bodyColumns / list.length
    const isTerminal = e.surface === 'terminal'

    return (
      <Box gap={3}>
        {list.map(one => {
          const percent = Math.round(one.percentUsed)
          const left = untilReset(one.resetsAt, time)

          return (
            <Box gap={1} alignItems="center">
              <Text dimColor>{label(one.kind)}</Text>
              {room >= 28 && (
                <Box
                  width={10}
                  height={isTerminal ? 1 : 0.3}
                  backgroundColor={isTerminal ? 'rate_limit_empty' : 'promptBorder'}
                >
                  <Box
                    width={`${Math.min(100, percent)}%`}
                    height={isTerminal ? 1 : 0.3}
                    backgroundColor={color(percent)}
                  />
                </Box>
              )}
              <Text bold color={color(percent)}>
                {percent}%
              </Text>
              {room >= 44 && left !== null && <Text dimColor>resets in {left}</Text>}
            </Box>
          )
        })}
      </Box>
    )
  })
}
