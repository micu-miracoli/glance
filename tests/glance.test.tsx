import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { duration, untilReset } from '../hooks/format'

const NOW = Date.parse('2026-01-01T12:00:00Z')
const LIMITS = [
  { kind: 'five_hour', percentUsed: 42.4, resetsAt: '2026-01-01T14:10:00Z' },
  { kind: 'seven_day', percentUsed: 91, resetsAt: '2026-01-04T16:00:00Z' },
]

const band = (bodyColumns: number, surface: 'terminal' | 'desktop' = 'terminal') =>
  ({
    plugin: 'glance',
    component: 'AbovePrompt',
    requestId: 'band',
    surface,
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: false,
      maxRows: 10,
      bodyColumns,
      scroll: { offset: 0, bodyRows: 10 },
      view: {},
    },
  }) as const

function engine(on: On, rateLimits: typeof LIMITS = LIMITS) {
  const seen = { toasts: [] as string[], notes: [] as string[], runs: [] as string[][] }
  const clock = mock.clock(on, { now: NOW })
  mock.store(on)
  on('command.register', () => ({ value: { command: 'glance' } }))
  on('session.usage', () => ({ value: { startedAt: NOW, context: { window: 200000 }, rateLimits } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('ui.toast', (_, e) => {
    seen.toasts.push(String(e.text))
    return { value: undefined }
  })
  on('ui.notify', (_, e) => {
    seen.notes.push(e.text)
    return { value: { isSent: false, reason: 'no-channel' } }
  })
  on('process.run', (_, e) => {
    seen.runs.push([...e.argv])
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  return { seen, clock }
}

const GLANCE = {
  command: 'glance',
  args: '',
  origin: { kind: 'composer' },
  presentation: { isFullscreen: true, columns: 120 },
} as const
const START = { cwd: '/', surface: 'terminal', isInteractive: true } as const

test('durations read well', () => {
  expect(duration(400)).toBe('1s')
  expect(duration(192_000)).toBe('3m 12s')
  expect(duration(7_800_000)).toBe('2h 10m')
  expect(duration(86_400_000)).toBe('1d')
  expect(untilReset('2025-01-01T00:00:00Z', NOW)).toBe(null)
  expect(untilReset(undefined, NOW)).toBe(null)
})

test('the band shows each limit, and less of it when narrow', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount(band(120, surface))
    expect(await ui.find({ type: 'Text', text: /5-hour/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /42%/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /91%/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /resets in 2h 10m/ })).toBeDefined()
    await ui.unmount()
  }
  await clock.advance(600_000)
  const later = await $.ui.mount(band(120))
  expect(await later.find({ type: 'Text', text: /resets in 2h$/ })).toBeDefined()
  await later.unmount()
  const narrow = await $.ui.mount(band(50))
  expect(await narrow.find({ type: 'Text', text: /42%/ })).toBeDefined()
  expect(await narrow.find({ type: 'Text', text: /resets/ })).toBeUndefined()
  await narrow.unmount()
})

test('/glance hides the band and shows it again', async ($, on) => {
  engine(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.start(START)
  const shows = async () => {
    const ui = await $.ui.mount(band(120))
    const found = await ui.find({ type: 'Text', text: /42%/ })
    await ui.unmount()
    return found !== undefined
  }
  expect(await shows()).toBe(true)
  await $.command.run(GLANCE)
  expect(await shows()).toBe(false)
  await $.command.run(GLANCE)
  expect(await shows()).toBe(true)
})

test('a high limit warns once', async ($, on) => {
  const { seen } = engine(on)
  await $.session.start(START)
  const measure = { context: { window: 200000 }, rateLimits: LIMITS, changed: ['rateLimits' as const] }
  await $.session.measure(measure)
  await $.session.measure(measure)
  expect(seen.toasts).toEqual(['Week limit: 91% used, resets in 3d 4h'])
})

test('only a long turn of the main conversation notifies', async ($, on) => {
  const { seen, clock } = engine(on)
  const turn = { answer: '', durationMs: 192_000, isAborted: false, turnId: 't', reason: 'answer' } as const
  await $.turn.complete({ ...turn, durationMs: 5000 })
  await $.turn.complete({ ...turn, agentId: 'a' })
  await $.turn.complete({ ...turn, isAborted: true, reason: 'aborted' })
  await clock.settle()
  expect(seen.notes).toEqual([])
  await $.turn.complete(turn)
  await clock.settle()
  expect(seen.notes).toEqual(['Done after 3m 12s'])
  const programs = () => seen.runs.map(argv => argv[0]).sort()
  expect(programs()).toEqual(['/usr/bin/afplay', '/usr/bin/osascript'])
  expect(seen.runs.flat().join(' ')).toContain('Done after 3m 12s')
})

test('/glance sound turns the sound off and on, and leaves the row alone', async ($, on) => {
  const { seen, clock } = engine(on)
  await $.session.start(START)
  const turn = { answer: '', durationMs: 192_000, isAborted: false, turnId: 't', reason: 'answer' } as const
  const sounds = () => seen.runs.filter(argv => argv[0] === '/usr/bin/afplay').length
  await $.command.run({ ...GLANCE, args: 'sound' })
  await $.turn.complete(turn)
  await clock.settle()
  expect(sounds()).toBe(0)
  expect(seen.notes.length).toBe(1)
  const ui = await $.ui.mount(band(120))
  expect(await ui.find({ type: 'Text', text: /42%/ })).toBeDefined()
  await ui.unmount()
  await $.command.run({ ...GLANCE, args: 'sound' })
  await $.turn.complete(turn)
  await clock.settle()
  expect(sounds()).toBe(1)
})

test('the spinner says what the turn is doing', async ($, on) => {
  on('ui.render', { component: 'Spinner' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{e.props.message ?? e.props.word}</Text>
  })
  const props = { word: 'Sauteing', message: null, suffix: '…', mode: 'responding' } as const
  const spinner = { plugin: 'glance', component: 'Spinner', requestId: 's' } as const
  const ui = await $.ui.mount({ ...spinner, surface: 'terminal', props })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('Writing')
  await ui.unmount()
  const busy = await $.ui.mount({ ...spinner, surface: 'terminal', props: { ...props, message: 'Retrying' } })
  expect((await busy.find({ type: 'Text' }))?.text).toBe('Retrying')
  await busy.unmount()
})
