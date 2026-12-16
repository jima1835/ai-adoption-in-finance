// Unit tests for src/aboutSounds.js, the About page's Web Audio sounds, against
// a small fake Web Audio API. Covers the Safari failures: music left silent
// after the tab comes back, a context Safari leaves 'interrupted', the ringer
// switch (audio session), a frozen clock, and the old webkitAudioContext.
//   node --test tests/about_sounds.test.mjs
// The module keeps its state at module level, so each test imports a fresh
// copy. Time is driven by node:test's mock timers with the fake context's
// currentTime advanced alongside.
import test from 'node:test'
import assert from 'node:assert/strict'

const MUSIC_LEVEL = 2.9

class Param {
  constructor(value) {
    this.value = value
    this.calls = []
  }
  setValueAtTime(v, t) {
    this.calls.push(['set', v, t])
    return this
  }
  linearRampToValueAtTime(v, t) {
    this.calls.push(['linear', v, t])
    return this
  }
  exponentialRampToValueAtTime(v, t) {
    this.calls.push(['exp', v, t])
    return this
  }
  setTargetAtTime(v, t, tc) {
    this.calls.push(['target', v, t, tc])
    return this
  }
  cancelScheduledValues(t) {
    this.calls.push(['cancel', t])
    return this
  }
}

class Node {
  constructor(ctx, kind, params) {
    this.ctx = ctx
    this.kind = kind
    for (const [k, v] of Object.entries(params)) this[k] = new Param(v)
    ctx.nodes.push(this)
  }
  // Old WebKit's connect() returned undefined, so chained connects threw.
  connect(to) {
    return this.ctx.oldConnect ? undefined : to
  }
  disconnect() {}
  start(at) {
    this.startedAt = at
  }
  stop(at) {
    this.stoppedAt = at ?? this.ctx.currentTime
  }
}

class FakeAudioContext {
  constructor() {
    this.state = 'running'
    this.currentTime = 0
    this.sampleRate = 44100
    this.destination = {}
    this.nodes = []
    this.calls = [] // 'resume' and 'suspend', in order
    this.listeners = new Set()
    this.resumeMode = 'resolve' // or 'pending' (WebKit when blocked), 'reject'
    this.frozen = false // currentTime stops advancing while 'running'
    FakeAudioContext.last = this
  }
  addEventListener(type, fn) {
    if (type === 'statechange') this.listeners.add(fn)
  }
  removeEventListener(type, fn) {
    if (type === 'statechange') this.listeners.delete(fn)
  }
  setState(state) {
    this.state = state
    for (const fn of [...this.listeners]) fn()
  }
  resume() {
    this.calls.push('resume')
    if (this.resumeMode === 'pending') return new Promise(() => {})
    if (this.resumeMode === 'reject') return Promise.reject(new Error('no'))
    return Promise.resolve().then(() => this.setState('running'))
  }
  suspend() {
    this.calls.push('suspend')
    return Promise.resolve().then(() => this.setState('suspended'))
  }
  createGain() {
    return new Node(this, 'gain', { gain: 1 })
  }
  createBiquadFilter() {
    return new Node(this, 'filter', { frequency: 350, Q: 1 })
  }
  createOscillator() {
    return new Node(this, 'osc', { frequency: 440, detune: 0 })
  }
  createBufferSource() {
    return new Node(this, 'source', {})
  }
  createDynamicsCompressor() {
    return new Node(this, 'compressor', {
      threshold: -24,
      knee: 30,
      ratio: 12,
      attack: 0.003,
      release: 0.25,
    })
  }
  createBuffer(channels, length) {
    const data = new Float32Array(length)
    return { getChannelData: () => data }
  }
}

class OldWebkitAudioContext extends FakeAudioContext {
  constructor() {
    super()
    this.oldConnect = true
  }
}

// A fake window with listeners that can be fired by hand.
function fakeWindow(extra = { AudioContext: FakeAudioContext }) {
  const listeners = new Map()
  return {
    ...extra,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(fn)
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn)
    },
    fire(type) {
      for (const fn of listeners.get(type) ?? []) fn({ type })
    },
  }
}

const navDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
function setNavigator(value) {
  Object.defineProperty(globalThis, 'navigator', {
    value,
    configurable: true,
    writable: true,
  })
}
function restoreNavigator() {
  if (navDesc) Object.defineProperty(globalThis, 'navigator', navDesc)
  else delete globalThis.navigator
}

let copies = 0
const timed = new WeakSet()
async function fresh(t, win = fakeWindow()) {
  globalThis.window = win
  if (!timed.has(t)) {
    timed.add(t)
    t.mock.timers.enable({ apis: ['setTimeout'] })
    t.after(() => {
      delete globalThis.window
      restoreNavigator()
    })
  }
  copies += 1
  return import(`../src/aboutSounds.js?case=${copies}`)
}

const flush = () => new Promise((resolve) => setImmediate(resolve))

// Advance mock time by `ms`, moving the context's clock with it while it runs.
async function advance(t, ms) {
  const ctx = FakeAudioContext.last
  for (let i = 0; i < ms; i += 25) {
    if (ctx.state === 'running' && !ctx.frozen) ctx.currentTime += 0.025
    t.mock.timers.tick(25)
    await flush()
  }
}

// The music bus: the gain the music fades up to MUSIC_LEVEL.
const musicBuses = (ctx) =>
  ctx.nodes.filter(
    (n) =>
      n.kind === 'gain' &&
      n.gain.calls.some((c) => c[0] === 'linear' && c[1] === MUSIC_LEVEL),
  )

// Whether the bus is brought back up to MUSIC_LEVEL after its last fade to 0.
function restoredAfterFade(bus) {
  const calls = bus.gain.calls
  const lastZero = calls.findLastIndex((c) => c[0] === 'linear' && c[1] === 0)
  assert.ok(lastZero >= 0, 'the bus was never faded to 0')
  return calls
    .slice(lastZero + 1)
    .some(
      (c) => (c[0] === 'linear' || c[0] === 'target') && c[1] === MUSIC_LEVEL,
    )
}

const beds = (ctx) => ctx.nodes.filter((n) => n.kind === 'source' && n.loop)

test('hide/show with a resume that never settles: music comes back', async (t) => {
  const s = await fresh(t)
  assert.equal(s.enableSound(), true)
  const ctx = FakeAudioContext.last
  s.startMusic()
  await advance(t, 2000)
  s.stopMusic(1) // tab hidden
  ctx.setState('interrupted')
  ctx.resumeMode = 'pending'
  s.startMusic() // tab visible again
  await advance(t, 1200) // past the fade
  ctx.setState('running')
  await advance(t, 2000)
  const buses = musicBuses(ctx)
  assert.equal(buses.length, 1, 'one music bus')
  assert.ok(
    restoredAfterFade(buses[0]),
    'music bus is never ramped back to 2.9 after its fade to 0',
  )
  assert.equal(beds(ctx).length, 1, 'one fire bed')
})

test('enableSound() calls resume() when the state is interrupted', async (t) => {
  const s = await fresh(t)
  s.enableSound()
  const ctx = FakeAudioContext.last
  ctx.resumeMode = 'pending'
  ctx.setState('interrupted')
  s.enableSound()
  assert.deepEqual(ctx.calls, ['resume'])
})

test('playPlace() calls resume() when the context is not running', async (t) => {
  const s = await fresh(t)
  s.enableSound()
  const ctx = FakeAudioContext.last
  ctx.resumeMode = 'pending'
  ctx.setState('suspended')
  assert.ok(s.playPlace('author'))
  assert.deepEqual(ctx.calls, ['resume'])
})

test('a user gesture while sound is on wakes a non-running context', async (t) => {
  const win = fakeWindow()
  const s = await fresh(t, win)
  s.enableSound()
  s.watchIdle(true)
  const ctx = FakeAudioContext.last
  ctx.resumeMode = 'pending'
  win.fire('pointerdown') // running: nothing to do
  assert.deepEqual(ctx.calls, [])
  ctx.setState('interrupted')
  win.fire('touchend')
  assert.deepEqual(ctx.calls, ['resume'])
  win.fire('pointerup')
  assert.deepEqual(ctx.calls, ['resume', 'resume'])
  s.watchIdle(false)
  win.fire('pointerdown')
  assert.equal(ctx.calls.length, 2, 'no wake once the watcher is off')
})

test('audio session follows the music: playback while wanted, auto after', async (t) => {
  const session = { type: 'auto' }
  setNavigator({ audioSession: session })
  const s = await fresh(t)
  s.enableSound()
  assert.equal(session.type, 'playback', 'enableSound sets playback')
  s.startMusic()
  await advance(t, 1000)
  s.stopMusic(1)
  await advance(t, 1200)
  assert.equal(session.type, 'auto', 'back to auto once the music is gone')
  s.startMusic()
  assert.equal(session.type, 'playback', 'startMusic sets playback again')

  setNavigator({})
  const s2 = await fresh(t)
  assert.doesNotThrow(() => s2.enableSound())
  assert.doesNotThrow(() => s2.startMusic())
})

test('frozen clock: suspend() then resume() only when the clock stands still', async (t) => {
  const s = await fresh(t)
  s.enableSound()
  const ctx = FakeAudioContext.last
  ctx.frozen = true
  s.startMusic()
  await advance(t, 500)
  assert.deepEqual(ctx.calls, ['suspend', 'resume'])

  const s2 = await fresh(t)
  s2.enableSound()
  const ctx2 = FakeAudioContext.last
  s2.startMusic()
  await advance(t, 1000)
  assert.deepEqual(ctx2.calls, [])
})

test('only webkitAudioContext: enableSound() returns false, no throw', async (t) => {
  const s = await fresh(
    t,
    fakeWindow({ webkitAudioContext: OldWebkitAudioContext }),
  )
  let on
  assert.doesNotThrow(() => {
    on = s.enableSound()
  })
  assert.equal(on, false)
})

test('healthy path: notes scheduled, one scheduler through a quick off/on', async (t) => {
  const s = await fresh(t)
  s.enableSound()
  const ctx = FakeAudioContext.last
  s.startMusic()
  await advance(t, 2000)
  let buses = musicBuses(ctx)
  assert.equal(buses.length, 1)
  assert.ok(ctx.nodes.some((n) => n.kind === 'osc' && n.startedAt > 0))
  s.stopMusic(1)
  await advance(t, 300)
  s.startMusic() // within the fade
  await advance(t, 2000)
  buses = musicBuses(ctx)
  assert.equal(buses.length, 1, 'no second bus')
  assert.ok(restoredAfterFade(buses[0]))
  assert.equal(beds(ctx).length, 1, 'one fire bed')
  assert.equal(beds(ctx)[0].stoppedAt, undefined, 'the bed still plays')
})

test('hide, show, hide again with resume pending: the music is torn down', async (t) => {
  const s = await fresh(t)
  s.enableSound()
  const ctx = FakeAudioContext.last
  s.startMusic()
  await advance(t, 2000)
  s.stopMusic(1) // hidden
  ctx.setState('interrupted')
  ctx.resumeMode = 'pending'
  s.startMusic() // visible, resume() never settles
  await advance(t, 1200)
  s.stopMusic(1) // hidden again
  await advance(t, 1200)
  assert.notEqual(beds(ctx)[0].stoppedAt, undefined, 'the fire bed is stopped')
})
