// Sounds for the About page's island (AboutMap.jsx), synthesised in the
// browser with the Web Audio API: no audio files. Off until the reader turns
// them on; the AudioContext is made on that click (a user gesture), never on
// page load. One sound at a time: a new one stops the last. Everything runs
// through one master gain; the place sounds go through a +9 dB stage on top
// of it so they sit clearly over the background music (startMusic /
// stopMusic, at the end), which plays while sound is on. Every sound fades in
// and out so nothing clicks. A context the browser has suspended (or Safari
// has 'interrupted') is resumed on Sound on, on each place sound and on the
// reader's taps and keys while sound is on.

const MASTER = 0.125 // ≈ -18 dBFS
const PLACE_LIFT = 2.83 // +9 dB for the place sounds, over the music
// Per-place level trims. Contact and the gate's horn were made softer on
// request: they stay the quietest place sounds, 6–10 dB under the others in
// peak (about -20 dBFS peak, -32 RMS), yet above the music while it is
// ducked. The camp and the hall are lifted a little so that gap holds; the
// mine is trimmed so its clinks peak near -10 dBFS with the music under it.
const TRIM = {
  contact: 1.9,
  independence: 1,
  author: 1.41,
  methodology: 1.4,
  publications: 0.71,
}
const FADE_IN = 0.02
// A sound's natural end has a release of ~0.6–0.9s; one interrupted by
// another place, a closed pop-up or Sound off fades over 0.7s, and the next
// may start under it (a short crossfade).
const TAIL = 0.75
const CUT = 0.7
// The fade curve: an exponential approach (setTargetAtTime) with this time
// constant, so a fade sounds even rather than dropping away at its start.
const FADE_TC = 0.18

let ctx = null
let master = null
let placeBus = null
let noise = null
let current = null

// On an iPhone the ringer switch mutes Web Audio in the default audio session;
// 'playback' plays through it but pauses other apps' audio, hence the reset to
// 'auto' when the music stops. Safari 16.4+ only; elsewhere this does nothing.
function setSession(type) {
  try {
    const s = navigator.audioSession
    if (s && s.type !== type) s.type = type
  } catch {
    /* no audio session API */
  }
}

// Resume the context if the browser has suspended it or Safari has
// 'interrupted' it; a refused resume() is ignored.
function wake() {
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {})
}

// Called from the "Sound on" click. Returns false where Web Audio is missing
// (old Safari's webkitAudioContext is not used: its connect() does not chain).
export function enableSound() {
  if (typeof window === 'undefined') return false
  const AC = window.AudioContext
  if (!AC) return false
  setSession('playback')
  if (!ctx) {
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = MASTER
    // A gentle safety limiter last in line, so nothing can clip.
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -6
    limiter.knee.value = 3
    limiter.ratio.value = 12
    limiter.attack.value = 0.003
    limiter.release.value = 0.2
    master.connect(limiter).connect(ctx.destination)
    placeBus = ctx.createGain()
    placeBus.gain.value = PLACE_LIFT
    placeBus.connect(master)
    // Two seconds of white noise, shared by every sound that needs it.
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  wake()
  return true
}

export function stopSound() {
  if (!current || !ctx) return
  const { voice, trim, sources } = current
  const t = ctx.currentTime
  voice.gain.cancelScheduledValues(t)
  voice.gain.setValueAtTime(voice.gain.value, t)
  voice.gain.setTargetAtTime(0, t, FADE_TC)
  for (const s of sources) {
    try {
      s.stop(t + CUT + 0.05)
    } catch {
      /* already stopped */
    }
  }
  setTimeout(
    () => {
      voice.disconnect()
      trim.disconnect()
    },
    (CUT + 0.2) * 1000,
  )
  unduckMusic(t)
  current = null
}

// --- building blocks ---------------------------------------------------------
// Each takes the sound's kit { t, out, sources } and returns nothing; every
// source it starts is pushed to `sources` so stopSound() can end it.

function env(g, t, peak, attack, hold, release) {
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(peak, t + attack)
  g.gain.setValueAtTime(peak, t + attack + hold)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release)
}

// Once every source in `sources` has ended, disconnect `nodes` (the filters
// and gains made for them), so nothing is left attached to the graph.
function releaseAfter(sources, nodes) {
  let left = sources.length
  for (const src of sources)
    src.onended = () => {
      left -= 1
      if (left === 0) for (const n of nodes) n.disconnect()
    }
}

function noiseThrough(k, type, freq, q, start, dur) {
  const src = ctx.createBufferSource()
  src.buffer = noise
  src.loop = true
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = ctx.createGain()
  g.gain.value = 0
  src.connect(f).connect(g).connect(k.out)
  src.start(start, Math.random())
  src.stop(start + dur)
  releaseAfter([src], [f, g])
  k.sources.push(src)
  return { g, f }
}

function osc(k, type, freq, start, dur) {
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freq, start)
  const g = ctx.createGain()
  g.gain.value = 0
  o.connect(g).connect(k.out)
  o.start(start)
  o.stop(start + dur)
  releaseAfter([o], [g])
  k.sources.push(o)
  return { o, g }
}

// --- the sounds --------------------------------------------------------------
// Each returns its length in seconds.

// Author, the camp: a crackling fire under two or three soft bird chirps.
function village(k) {
  const { t } = k
  const bed = noiseThrough(k, 'lowpass', 700, 0.5, t, 2.2)
  env(bed.g, t, 0.18, 0.15, 1.1, 0.8)
  const crackle = noiseThrough(k, 'bandpass', 2400, 1.2, t, 1.6)
  for (let i = 0; i < 14; i++) {
    const at = t + 0.05 + Math.random() * 1.35
    crackle.g.gain.setValueAtTime(0, at)
    crackle.g.gain.linearRampToValueAtTime(
      0.35 + Math.random() * 0.3,
      at + 0.004,
    )
    crackle.g.gain.exponentialRampToValueAtTime(0.0001, at + 0.03)
  }
  for (const at of [0.3, 0.42, 0.95]) {
    const s = t + at
    const c = osc(k, 'sine', 2600, s, 0.14)
    c.o.frequency.exponentialRampToValueAtTime(4100, s + 0.09)
    const m = osc(k, 'sine', 38, s, 0.14)
    m.g.gain.value = 260
    m.g.disconnect()
    m.g.connect(c.o.frequency)
    env(c.g, s, 0.14, 0.012, 0.05, 0.06)
  }
  return 2.1
}

// Contact, the ship at the dock: a calm harbour at dusk. Two soft laps of
// water (noise low-passed near 1.2 kHz, slow swells), one faint creak of
// rope on wood, and one soft low D under it, in the music's key. About 7 dB
// under what it was, with no sharp transients.
function bustle(k) {
  const { t } = k
  const water = noiseThrough(k, 'lowpass', 1200, 0.6, t, 2.2)
  water.g.gain.setValueAtTime(0, t)
  for (const [at, peak] of [
    [0, 0.16],
    [0.6, 0.12],
  ]) {
    water.g.gain.linearRampToValueAtTime(peak, t + at + 0.3)
    water.g.gain.linearRampToValueAtTime(0.03, t + at + 0.6)
  }
  water.g.gain.linearRampToValueAtTime(0.0001, t + 2.1)
  // The creak: a low, gliding tone through a narrow band, very quiet.
  const c = osc(k, 'triangle', 190, t + 0.5, 0.4)
  c.o.frequency.linearRampToValueAtTime(150, t + 0.85)
  c.g.disconnect()
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 400
  band.Q.value = 3
  c.g.connect(band).connect(k.out)
  env(c.g, t + 0.5, 0.05, 0.08, 0.15, 0.12)
  // One soft low note: D3.
  const note = osc(k, 'sine', 146.83, t + 0.15, 1.75)
  env(note.g, t + 0.15, 0.09, 0.25, 0.45, 0.85)
  return 2.1
}

// Independence, the gate: two soft horn notes, a gentle "doo-doo" rather
// than a fanfare. About 6 dB under the other sounds, a slow attack and a
// low-pass near 1.6 kHz, so there is no brassy edge.
function fanfare(k) {
  const { t } = k
  const notes = [
    [392, 0, 0.28],
    [523.25, 0.34, 0.5],
  ]
  for (const [freq, at, len] of notes) {
    const s = t + at
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.Q.value = 0.7
    f.frequency.setValueAtTime(600, s)
    f.frequency.linearRampToValueAtTime(1600, s + 0.12)
    const g = ctx.createGain()
    env(g, s, 0.16, 0.09, len - 0.15, 0.7)
    f.connect(g).connect(k.out)
    const vib = osc(k, 'sine', 5, s, len + 0.75)
    vib.g.gain.setValueAtTime(0, s)
    vib.g.gain.linearRampToValueAtTime(3, s + 0.25)
    vib.g.disconnect()
    for (const cents of [0, 6]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = freq
      o.detune.value = cents
      vib.g.connect(o.frequency)
      o.connect(f)
      o.start(s)
      o.stop(s + len + 0.75)
      k.sources.push(o)
    }
  }
  return 1.65
}

// Methodology, the outpost: soft wind and one sonar-like ping.
// The 'return' variant answers it on coming back from the Methodology page:
// a shorter breath of wind and the ping a fifth higher, softer.
function ambient(k, variant) {
  const { t } = k
  const back = variant === 'return'
  const len = back ? 1.1 : 1.6
  const wind = noiseThrough(k, 'lowpass', 400, 0.9, t, len + 0.45)
  wind.f.frequency.setValueAtTime(380, t)
  wind.f.frequency.linearRampToValueAtTime(back ? 700 : 900, t + len / 2)
  wind.f.frequency.linearRampToValueAtTime(480, t + len - 0.1)
  env(wind.g, t, back ? 0.28 : 0.4, 0.3, back ? 0.35 : 0.6, 0.8)
  const pings = back
    ? [[0.25, 0.2]]
    : [
        [0.35, 0.3],
        [0.62, 0.09],
      ]
  for (const [at, peak] of pings) {
    const p = osc(k, 'sine', back ? 1770 : 1180, t + at, 1.0)
    env(p.g, t + at, peak, 0.006, 0.02, back ? 0.6 : 0.8)
  }
  return back ? 1.5 : 1.9
}

// Releases, the lighthouse: a low foghorn swell, very soft.
// The 'return' variant answers it on coming back from the Releases page: the
// same horn a fourth higher, shorter and softer.
function foghorn(k, variant) {
  const { t } = k
  const back = variant === 'return'
  const up = back ? 4 / 3 : 1
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 340 * up
  f.Q.value = 0.7
  const g = ctx.createGain()
  if (back) env(g, t, 0.2, 0.3, 0.3, 0.7)
  else env(g, t, 0.3, 0.45, 0.6, 0.8)
  f.connect(g).connect(k.out)
  for (const [freq, type] of [
    [110, 'sawtooth'],
    [110.7, 'sawtooth'],
    [55, 'sine'],
  ]) {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = freq * up
    o.connect(f)
    o.start(t)
    o.stop(t + (back ? 1.5 : 2.0))
    k.sources.push(o)
  }
  return back ? 1.45 : 1.9
}

// Publications, the mine: two pickaxe clinks (inharmonic metal partials).
function clinks(k) {
  const { t } = k
  for (const [at, peak] of [
    [0.05, 0.22],
    [0.47, 0.18],
  ]) {
    const s = t + at
    for (const [freq, decay] of [
      [2210, 0.32],
      [3517, 0.22],
      [5130, 0.15],
      [6740, 0.1],
    ]) {
      const p = osc(k, 'sine', freq, s, decay + 0.05)
      env(p.g, s, peak, 0.002, 0, decay)
    }
    const tick = noiseThrough(k, 'highpass', 3000, 0.7, s, 0.05)
    env(tick.g, s, 0.25, 0.001, 0, 0.02)
  }
  return 1.0
}

const SOUNDS = {
  author: village,
  contact: bustle,
  independence: fanfare,
  methodology: ambient,
  releases: foghorn,
  publications: clinks,
}

// Play a place's sound (only once enableSound() has run). `variant: 'return'`
// plays its answer on coming back from that place's page (Releases and
// Methodology have one; the others ignore it). Returns { seconds, sources }
// for the QA harness, or null if nothing played.
export function playPlace(key, { variant } = {}) {
  const make = SOUNDS[key]
  if (!ctx || !make) return null
  wake()
  stopSound()
  const t = ctx.currentTime + 0.01
  const voice = ctx.createGain()
  const trim = ctx.createGain()
  trim.gain.value = TRIM[key] ?? 1
  voice.connect(trim).connect(placeBus)
  const k = { t, out: voice, sources: [] }
  const seconds = make(k, variant)
  duckMusic(t, seconds)
  voice.gain.setValueAtTime(0, t)
  voice.gain.linearRampToValueAtTime(1, t + FADE_IN)
  // Each sound's own release now runs ~0.6–0.9s; this last taper only makes
  // sure it is silent by the time its sources stop.
  voice.gain.setTargetAtTime(0, t + seconds - 0.25, 0.08)
  const mine = { voice, trim, sources: k.sources }
  current = mine
  setTimeout(
    () => {
      if (current !== mine) return // stopSound() took it over
      voice.disconnect()
      trim.disconnect()
      current = null
    },
    (seconds + 0.4) * 1000,
  )
  return { seconds, sources: k.sources.length }
}

// --- background music ----------------------------------------------------------
// A quiet lo-fi house loop under a campfire, for the About page while sound is
// on: 104 BPM; electric-piano 7th chords as the main voice (Dm9, G13, Cmaj9,
// Am7, one bar each, a detuned triangle pair plus a soft octave, low-passed
// at 2.8 kHz); a bass with harmonics (saw through a 600 Hz low-pass, over a
// little sine sub); a soft kick with its body at 100–150 Hz and a faint
// click; a shaker on the off-beats; a crackling fire. So it is heard on
// laptop speakers, most of its energy sits between 200 Hz and 3 kHz. Every
// 8th bar drops the kick and the second 8 bars lift the voicings. Measured
// offline over 8 bars at the output: about -27 dBFS RMS, peaks -14 dBFS,
// a fifth of its energy below 150 Hz; the place sounds peak 1-15 dB above
// it, and it dips 9 dB while one plays.

const BPM = 104
// Phrases: the music plays PHRASE_BARS bars (32 bars ≈ 74s), fades out over
// PHRASE_FADE seconds, rests PHRASE_GAP seconds (only the fire's bed goes
// on), then fades back in on the next phrase.
const PHRASE_BARS = 32
const PHRASE_FADE = 4.5
const PHRASE_GAP = 3
const STEP = 60 / BPM / 4 // one sixteenth
const MUSIC_LEVEL = 2.9 // the bus, before the master gain
const FADE_UP = 1.5
// Notes are scheduled this far ahead, so a main-thread stall of up to ~0.28s
// drops nothing.
const LOOKAHEAD = 0.3
const TICK_MS = 25

const midi = (n) => 440 * 2 ** ((n - 69) / 12)
// [bass root, chord notes, the lifted voicing for bars 9–16]
const CHORDS = [
  [38, [53, 57, 60, 64], [57, 60, 64, 65]], // Dm9: F A C E / A C E F
  [43, [53, 59, 64, 67], [59, 64, 65, 69]], // G13: F B E G / B E F A
  [36, [52, 55, 59, 62], [55, 59, 62, 64]], // Cmaj9: E G B D / G B D E
  [45, [55, 60, 64, 67], [60, 64, 67, 72]], // Am7: G C E G / C E G C
]

// `end` is set from stopMusic() until the music is back up or let go of:
// the bus is fading to, or sitting at, 0. `endGen` is the musicGen it was
// armed in.
let music = null // { bus, swell, bed, timer, step, phrase, next, end, endGen }
// Bumped by every startMusic(): a stop armed before it can never fire after.
let musicGen = 0
let musicWanted = false
let stateHook = null

function burst(bus, at, type, freq, q, peak, len) {
  const src = ctx.createBufferSource()
  src.buffer = noise
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(peak, at + 0.003)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  src.connect(f).connect(g).connect(bus)
  src.start(at, Math.random())
  src.stop(at + len + 0.01)
  releaseAfter([src], [f, g])
}

function musicKick(bus, at) {
  const o = ctx.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(150, at)
  o.frequency.exponentialRampToValueAtTime(58, at + 0.09)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(0.3, at + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26)
  o.connect(g).connect(bus)
  o.start(at)
  o.stop(at + 0.28)
  releaseAfter([o], [g])
  burst(bus, at, 'bandpass', 2200, 0.8, 0.04, 0.012) // the click
}

function musicKeys(bus, notes, at, len, peak) {
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 2800
  f.Q.value = 0
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(peak, at + 0.03)
  g.gain.setTargetAtTime(peak * 0.85, at + 0.03, 0.6)
  g.gain.setTargetAtTime(0, at + len, 0.3)
  f.connect(g).connect(bus)
  const sources = []
  const nodes = [f, g]
  for (const n of notes)
    for (const [type, mult, cents, lvl] of [
      ['triangle', 1, -7, 1],
      ['triangle', 1, 7, 1],
      ['sine', 2, 0, 0.35],
    ]) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = midi(n) * mult
      o.detune.value = cents
      const og = ctx.createGain()
      og.gain.value = lvl
      o.connect(og).connect(f)
      o.start(at)
      o.stop(at + len + 1.5)
      sources.push(o)
      nodes.push(og)
    }
  releaseAfter(sources, nodes)
}

function musicBass(bus, n, at, len) {
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 600
  f.Q.value = 2
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(0.16, at + 0.015)
  g.gain.setTargetAtTime(0, at + len, 0.06)
  f.connect(g).connect(bus)
  const sources = []
  const nodes = [f, g]
  for (const [type, mult, lvl] of [
    ['sawtooth', 1, 1],
    ['sine', 0.5, 0.6],
  ]) {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = midi(n + 12) * mult
    const og = ctx.createGain()
    og.gain.value = lvl
    o.connect(og).connect(f)
    o.start(at)
    o.stop(at + len + 0.4)
    sources.push(o)
    nodes.push(og)
  }
  releaseAfter(sources, nodes)
}

// One sixteenth of the pattern.
// `bus` takes the music (through the phrase's swell), `fire` the campfire
// pops; `phrase` is the phrase's number, which turns the starting chord and
// swaps the voicings, so no two phrases in a row are the same.
function musicStep(bus, fire, step, at, phrase) {
  const bar = Math.floor(step / 16)
  const s = step % 16
  const [root, low, high] = CHORDS[(bar + phrase) % 4]
  const notes = (Math.floor(bar / 8) + phrase) % 2 ? high : low
  const beat = STEP * 4
  if (s % 4 === 0 && bar % 8 !== 7) musicKick(bus, at)
  if (s % 4 === 2) burst(bus, at, 'highpass', 6500, 0, 0.045, 0.05)
  else if (s % 2 === 1) burst(bus, at, 'highpass', 6500, 0, 0.025, 0.04)
  if (s === 0) musicKeys(bus, notes, at, beat * 2.6, 0.058)
  if (s === 10) musicKeys(bus, notes.slice(1), at, beat * 1.2, 0.045)
  if (s === 0) musicBass(bus, root, at, beat * 1.4)
  if (s === 7 || s === 10) musicBass(bus, root, at, beat * 0.4)
  // The fire: a few quiet pops.
  if (Math.random() < 0.18)
    burst(
      fire,
      at + Math.random() * STEP,
      'bandpass',
      2000 + Math.random() * 1500,
      1.2,
      0.1 + Math.random() * 0.1,
      0.025,
    )
}

// Start (or fade back in) the music; only once enableSound() has run, and
// only once the context is running (resumed first if the browser suspended
// it).
export function startMusic() {
  if (!ctx) return false
  setSession('playback')
  musicGen += 1
  musicWanted = true
  const gen = musicGen
  const go = () => {
    if (!musicWanted || gen !== musicGen) return
    const t = ctx.currentTime
    if (music) {
      music.bus.gain.cancelScheduledValues(t)
      music.bus.gain.setValueAtTime(music.bus.gain.value, t)
      music.bus.gain.linearRampToValueAtTime(MUSIC_LEVEL, t + FADE_UP)
      clearTimeout(music.end)
      music.end = null
      return
    }
    const bus = ctx.createGain()
    bus.gain.setValueAtTime(0, t)
    bus.gain.linearRampToValueAtTime(MUSIC_LEVEL, t + FADE_UP)
    bus.connect(master)
    // The fire's bed: low-passed noise under everything.
    const bed = ctx.createBufferSource()
    bed.buffer = noise
    bed.loop = true
    const bf = ctx.createBiquadFilter()
    bf.type = 'lowpass'
    bf.frequency.value = 900
    const bg = ctx.createGain()
    bg.gain.value = 0.025
    bed.connect(bf).connect(bg).connect(bus)
    bed.start(t)
    // The phrase's own swell sits under the bus, so the phrase fades never
    // touch the bus's fades and ducking.
    const swell = ctx.createGain()
    swell.connect(bus)
    music = {
      bus,
      swell,
      bed,
      step: 0,
      phrase: 0,
      next: t + 0.05,
      timer: null,
      end: null,
    }
    const m = music
    phraseSwell(m, m.next, true)
    const tick = () => {
      while (m.next < ctx.currentTime + LOOKAHEAD) {
        if (m.step >= PHRASE_BARS * 16) {
          // The phrase is over: rest, then the next one.
          m.step = 0
          m.phrase += 1
          m.next += PHRASE_GAP
          phraseSwell(m, m.next, false)
          continue
        }
        // A step whose time has already passed (the timer was held up, e.g.
        // in a background tab) is skipped, not played late in a burst.
        if (m.next >= ctx.currentTime - 0.02)
          musicStep(m.swell, m.bus, m.step, m.next, m.phrase)
        m.step += 1
        m.next += STEP
      }
      m.timer = setTimeout(tick, TICK_MS)
    }
    tick()
  }
  // If the context comes (back) to 'running' later, e.g. after an iOS
  // interruption or a resume() that failed or never settled (WebKit leaves a
  // blocked one pending), start the music then, or bring it back up if a
  // stop faded it out meanwhile. The generation guard in go() keeps it to one
  // scheduler.
  if (!stateHook) {
    stateHook = () => {
      if (ctx.state === 'running' && musicWanted && (!music || music.end))
        startMusic()
    }
    ctx.addEventListener?.('statechange', stateHook)
  }
  if (ctx.state === 'running') {
    go()
    checkClock(gen)
  } else ctx.resume().then(go, () => {})
  return true
}

// WebKit can leave a context 'running' with its clock stopped after the tab
// was in the background. If the clock has not moved 0.4s after a start,
// suspend and resume the context once, which restarts it.
function checkClock(gen) {
  const t0 = ctx.currentTime
  setTimeout(() => {
    if (gen !== musicGen || !musicWanted || ctx.state !== 'running') return
    if (ctx.currentTime !== t0) return
    ctx
      .suspend()
      .then(() => ctx.resume())
      .catch(() => {})
  }, 400)
}

// One phrase's swell, from its start `at`: fade in (not on the first, which
// the bus already fades in), hold, fade out by its last bar's end.
function phraseSwell(m, at, first) {
  const len = PHRASE_BARS * 16 * STEP
  const fade = Math.min(PHRASE_FADE, len / 3)
  const g = m.swell.gain
  // Exponential ramps: even in loudness, like the other fades.
  if (first) g.setValueAtTime(1, at)
  else {
    g.setValueAtTime(0.0001, at)
    g.exponentialRampToValueAtTime(1, at + fade)
  }
  g.setValueAtTime(1, at + len - fade)
  g.exponentialRampToValueAtTime(0.0001, at + len)
  g.setValueAtTime(0, at + len)
}

// Fade the music out over `fade` seconds, then stop its timer and bed and
// let go of its bus, and hand the audio session back. Notes already
// scheduled end on their own.
export function stopMusic(fade = 1) {
  musicWanted = false
  if (stateHook) {
    ctx.removeEventListener?.('statechange', stateHook)
    stateHook = null
  }
  if (!music || !ctx) {
    setSession('auto')
    return
  }
  const m = music
  // Already fading out; let that fade finish. A fade armed before a
  // startMusic() that is still waiting on resume() will not let go of the
  // music, so this stop arms its own.
  if (m.end && m.endGen === musicGen) return
  clearTimeout(m.end)
  const t = ctx.currentTime
  m.bus.gain.cancelScheduledValues(t)
  m.bus.gain.setValueAtTime(m.bus.gain.value, t)
  m.bus.gain.linearRampToValueAtTime(0, t + fade)
  const gen = musicGen
  m.endGen = gen
  m.end = setTimeout(
    () => {
      // A startMusic() since this stop was armed keeps the music: it has
      // brought the bus back up, or the statechange hook will once the
      // context runs.
      if (gen !== musicGen || music !== m) return
      clearTimeout(m.timer)
      try {
        m.bed.stop()
      } catch {
        /* already stopped */
      }
      setTimeout(() => m.bus.disconnect(), 1500)
      music = null
      setSession('auto')
    },
    fade * 1000 + 50,
  )
}

// While a place sound plays the music dips 9 dB (so even the softest place
// sounds peak above it), then comes back smoothly over the sound's tail.
const DUCK = 0.355
function duckMusic(t, seconds) {
  if (!music || music.end) return
  const g = music.bus.gain
  g.cancelScheduledValues(t)
  g.setValueAtTime(g.value, t)
  g.linearRampToValueAtTime(MUSIC_LEVEL * DUCK, t + 0.15)
  g.setValueAtTime(MUSIC_LEVEL * DUCK, t + seconds - TAIL)
  g.setTargetAtTime(MUSIC_LEVEL, t + seconds - TAIL, FADE_TC)
}

// An interrupted sound: the music comes back over the same fade.
function unduckMusic(t) {
  if (!music || music.end) return
  const g = music.bus.gain
  g.cancelScheduledValues(t)
  g.setValueAtTime(g.value, t)
  g.setTargetAtTime(MUSIC_LEVEL, t, FADE_TC)
}

// --- inactivity ------------------------------------------------------------------
// With sound on, a minute with no activity from the reader turns it all off:
// the music fades over 2s, a playing place sound fades, and every onIdle()
// listener hears about it (AboutMap.jsx turns its Sound toggle off and says
// so). The minute keeps counting in a hidden tab and on other pages. While
// it watches, a tap, click or key also resumes a context the browser has
// suspended: Safari lets a resume() through only inside such a gesture, and
// on touch screens that is pointerup and touchend rather than the start.

const IDLE_MS = 60000
const IDLE_EVENTS = [
  'pointerdown',
  'pointerup',
  'pointermove',
  'keydown',
  'wheel',
  'scroll',
  'touchstart',
  'touchend',
]
let idleTimer = null
let idleWatching = false
let lastMove = 0
const idleHandlers = new Set()

export function onIdle(fn) {
  idleHandlers.add(fn)
  return () => idleHandlers.delete(fn)
}

function idleBump() {
  clearTimeout(idleTimer)
  idleTimer = setTimeout(goIdle, IDLE_MS)
}

function idleActivity(e) {
  if (e.type === 'pointermove') {
    const now = Date.now()
    if (now - lastMove < 1000) return
    lastMove = now
  } else if (e.type !== 'wheel' && e.type !== 'scroll') wake()
  idleBump()
}

// Start (on) or stop (off) watching for inactivity; only while sound is on.
export function watchIdle(on) {
  if (typeof window === 'undefined') return
  if (on === idleWatching) {
    if (on) idleBump()
    return
  }
  idleWatching = on
  const opts = { capture: true, passive: true }
  for (const type of IDLE_EVENTS) {
    if (on) window.addEventListener(type, idleActivity, opts)
    else window.removeEventListener(type, idleActivity, opts)
  }
  if (on) idleBump()
  else clearTimeout(idleTimer)
}

function goIdle() {
  watchIdle(false)
  stopSound()
  stopMusic(2)
  for (const fn of idleHandlers) fn()
}
