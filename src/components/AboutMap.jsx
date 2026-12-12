import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import PLACES from '../aboutIslandPlaces.json'
import src1920 from '../assets/about-island-1920.webp'
import src2880 from '../assets/about-island-2880.webp'
import src3840 from '../assets/about-island-3840.webp'
import {
  enableSound,
  onIdle,
  playPlace,
  startMusic,
  stopMusic,
  stopSound,
  watchIdle,
} from '../aboutSounds.js'
import './about-map.css'

// The few words each pop-up says, in plain speech. Every fact here is already
// on this page, on the Methodology or Releases page, or in README.md.
const TEASERS = {
  author:
    'Jiajun Ma built this as independent research, outside his work in institutional asset management, and reviews every row an AI agent drafts. Other contributors include Haochen Jiang.',
  independence:
    'Jiajun does this independently: no sponsor, no pay, no employer’s time, and nothing non-public from his job. Every call rests on public sources you can check.',
  contact: 'info[at]ai-adoption-in-finance.org',
  methodology:
    'Institutions are placed on four stages of internal AI adoption from public evidence only. Each row needs two dated events from first-party or staff-written sources, and a human verifies every agent-drafted row.',
}

// Publications: a short list, in the words the Publications section uses.
const PUBLICATIONS = [
  <>
    Working paper (coming soon):{' '}
    <em>AI on the Public Record: Asset Owners and Managers Compared</em>
  </>,
  <>
    AAAI symposium paper:{' '}
    <em>
      Publish the Disagreement: Instrumented Human Verification in an Agentic
      Research Pipeline
    </em>
    , Proceedings of the AAAI Symposium Series
  </>,
  'Public comments to NIST and the FSB',
]

// Releases: the latest release only (Releases.jsx has the full history).
const RELEASE = {
  version: 'v1.5.0',
  date: '12 December 2026',
  note: 'Corpus frozen at 119 institutions; site redesigned.',
}

// The places, in Tab order; each opens a pop-up. `hint` completes the
// place's accessible name ("Author: who built this project"); it is read
// after the visible label, never instead of it. A pop-up's actions: `more`
// opens the matching section below the map (its text, when not "Read more",
// names it); `link` goes elsewhere (`walk` gives a page change its slide
// direction). Where each place sits on the picture comes from
// aboutIslandPlaces.json, never from here.
const LANDMARKS = [
  {
    key: 'author',
    label: 'Author',
    hint: 'who built this project',
    link: { href: 'https://jiajunma.com', text: 'Read more on jiajunma.com' },
    more: 'About the author',
  },
  {
    key: 'independence',
    label: 'Independence statement',
    hint: 'how the project stays independent',
    more: true,
  },
  {
    key: 'publications',
    label: 'Publications',
    hint: 'papers and public comments',
    more: true,
  },
  { key: 'contact', label: 'Contact', hint: 'the email address' },
  {
    key: 'methodology',
    label: 'Methodology',
    hint: 'how institutions are classified',
    link: {
      href: '#/methodology',
      text: 'Read the full methodology',
      walk: 'east',
    },
  },
  {
    key: 'releases',
    label: 'Releases',
    hint: 'the latest version',
    title: RELEASE.version,
    link: { href: '#/releases', text: 'View all history', walk: 'east' },
  },
]

// What the picture shows, for readers who cannot see it.
const MAP_ALT =
  'Illustrated map of a small island at dusk, with six places that open this page’s sections or other pages. A settlers’ camp leads to Author, a stone gate with a yellow banner to the Independence statement, a domed building on the summit to Publications, a ship at the harbour dock to Contact, a Chinese-style hall on a stone terrace to Methodology, and a lighthouse to Releases. The View dashboard button is below the map.'

// The About page's map: an illustrated island with the places laid over it as
// real <button>s. A click on a place eases the picture in on it, shades
// everything around it, and then opens its pop-up. Props: `selected` — the
// open section's key or null; `onSelect(key)` — "Read more" calls it with the
// place's key (the page opens that section and moves focus to it); Esc with
// nothing open calls it with null.

const [IW, IH] = PLACES.size
const SPOT = PLACES.places
const pct = (f) => `${(f * 100).toFixed(2)}%`
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const pos = (pt) => (pt ? { left: pct(pt.x), top: pct(pt.y) } : null)

// Only places the JSON actually positions are drawn, so a place missing from
// it (or half-written) is skipped rather than read as undefined.
const PLACED = LANDMARKS.filter((l) => {
  const p = SPOT[l.key]
  return (
    p &&
    p.label &&
    p.focus &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    Number.isFinite(p.r)
  )
})

// Phones crop the empty sea around the island (fractions of the picture), so
// the island fills the screen's width. Every position stays a fraction of the
// whole picture; the picture layer is simply larger than the panel.
const CROP = {
  wide: { x: 0, y: 0, w: 1, h: 1 },
  narrow: { x: 0.07, y: 0.04, w: 0.845, h: 0.9 },
}

// One picture at three widths. Never swapped during interaction.
const SRCSET = `${src1920} 1920w, ${src2880} 2880w, ${src3840} 3840w`
const SIZES =
  '(max-width: 639px) 119vw, (max-width: 1131px) calc(100vw - 32px), 1100px'

// The focus zoom: how far in, and how long the move in takes (about-map.css
// carries the same timing: 900ms in, 600ms out).
const SCALE = { wide: 1.7, narrow: 2 }
const SETTLE = 900 // = the 900ms zoom-in transition in about-map.css
// Leaving for the dashboard: how long the page takes to fade to its
// background before the dashboard fades in.
const LEAVE_FADE = 280 // = the 280ms html[data-leaving] fade in about-map.css

// Phones get numbered pins and a list instead of chips on the sea.
// 639px: the same breakpoint as the phone rules in about-map.css.
const NARROW_MQ = '(max-width: 639px)'
function useNarrow() {
  // Read at first render where there is a window, so a phone never renders
  // the wide layout for one frame.
  const [narrow, setNarrow] = useState(
    () =>
      typeof window !== 'undefined' && !!window.matchMedia?.(NARROW_MQ).matches,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia(NARROW_MQ)
    const set = () => setNarrow(mq.matches)
    set()
    mq.addEventListener?.('change', set)
    return () => mq.removeEventListener?.('change', set)
  }, [])
  return narrow
}

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// The walk-over to another page needs View Transitions and a reader who has
// not asked for less motion; otherwise the place is a plain link.
const canWalk = () =>
  typeof document !== 'undefined' &&
  typeof document.startViewTransition === 'function' &&
  !reducedMotion()

// The page a reader left the map for, so that page can offer the way back
// (App.jsx); cleared on the next visit to the map. A later move to another
// page does not count as arriving from the island.
let fromIsland = null
export const cameFromIsland = (route) =>
  route ? fromIsland === route : fromIsland !== null
const setFromIsland = (route) => {
  fromIsland = route
}

// Sound is off until the reader turns it on; the choice lives in memory only
// (kept across page changes within the visit, forgotten on reload).
let soundOn = false
// A minute without activity turns sound off (aboutSounds.js), on this page or
// any other; coming back then finds it off.
onIdle(() => {
  soundOn = false
})

// The page the reader was on just before the latest route change, from the
// hash the browser left (any route change, including the back button).
// Empty on a direct load, so a return tone never plays then.
let lastLeft = null
if (typeof window !== 'undefined')
  window.addEventListener('hashchange', (e) => {
    try {
      lastLeft = new URL(e.oldURL).hash.replace(/^#\/?/, '').split('/')[0]
    } catch {
      lastLeft = null
    }
  })

// A control stepping aside: faded, out of the accessibility tree and inert.
const asideWhile = (on) =>
  // inert: '' is how React 18 writes the attribute; React 19 needs inert: true.
  on ? { 'data-hidden': 'true', 'aria-hidden': 'true', inert: '' } : {}

// Places that answer when the reader comes back from their page.
const ANSWERS = ['releases', 'methodology']

// The control icons: one set, 24px grid, 1.8 stroke, in currentColor.
function Icon({ name }) {
  const lines = {
    soundOn: [
      'M4 9.5h3.5L12 6v12l-4.5-3.5H4z',
      'M15.5 9.5a3.5 3.5 0 0 1 0 5',
      'M18 7a7 7 0 0 1 0 10',
    ],
    soundOff: ['M4 9.5h3.5L12 6v12l-4.5-3.5H4z', 'M16 9.5l5 5', 'M21 9.5l-5 5'],
    motionOn: [
      'M3 9c2-2.4 4-2.4 6 0s4 2.4 6 0 4-2.4 6 0',
      'M3 15c2-2.4 4-2.4 6 0s4 2.4 6 0 4-2.4 6 0',
    ],
    motionOff: [
      'M3 9c2-2.4 4-2.4 6 0s4 2.4 6 0 4-2.4 6 0',
      'M3 15c2-2.4 4-2.4 6 0s4 2.4 6 0 4-2.4 6 0',
      'M4 4l16 16',
    ],
  }[name]
  return (
    <svg
      className="amap-icon"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {lines.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

// `data-walk` on <html> picks how the next page change looks (about-map.css):
// a slide east, or a fade; it is cleared once that change has had time to
// run.
function startWalk(dir, hash) {
  const root = document.documentElement
  root.dataset.walk = dir
  setTimeout(() => {
    window.location.hash = hash
  }, 220)
  setTimeout(() => delete root.dataset.walk, 1200)
}

// To the dashboard: the About page fades to the page background, then the
// dashboard fades in (App.jsx's page cross-fade, or a CSS fade-in where
// that does not run). No hard cut. With motion reduced or paused there is no
// fade-out to wait for (the site's reduced-motion rule cuts it), so it goes
// at once.
function toDashboard(immediate) {
  const root = document.documentElement
  const go = () => {
    root.dataset.walk = 'fade'
    window.location.hash = '/'
    setTimeout(() => {
      delete root.dataset.walk
      delete root.dataset.leaving
    }, 1200)
  }
  if (immediate) {
    go()
    return
  }
  root.dataset.leaving = 'true'
  setTimeout(go, LEAVE_FADE)
}

// Where the picture moves to bring `key` into focus, all as fractions of the
// panel: the stage's translate (tx, ty) and scale (s), clamped so the
// picture's edge never shows, and where the landmark lands (lx, lr). On a wide
// panel the landmark goes to one side, leaving the other for the pop-up.
function framing(key, narrow) {
  const p = SPOT[key]
  if (!p?.focus) return null
  const c = narrow ? CROP.narrow : CROP.wide
  const s = narrow ? SCALE.narrow : SCALE.wide
  const fx = (p.focus.x - c.x) / c.w
  const fy = (p.focus.y - c.y) / c.h
  const goal = narrow ? 0.5 : fx < 0.5 ? 0.32 : 0.68
  const tx = clamp(goal - fx * s, 1 - s, 0)
  const ty = clamp(0.5 - fy * s, 1 - s, 0)
  const lx = fx * s + tx
  return {
    s,
    tx,
    ty,
    lx,
    lr: (p.r / c.w) * s,
    side: lx < 0.5 ? 'right' : 'left',
  }
}

// Chips sit centred on their JSON positions, inside the panel. Where two
// collide, the later one moves the shorter way out; the edge clamp always wins.
const EDGE = 6
const GAP = 6
function placeTags(W, H, sizes, avoid) {
  const out = {}
  const fit = (r) => {
    r.x = clamp(r.x, EDGE, W - EDGE - r.w)
    r.y = clamp(r.y, EDGE, H - EDGE - r.h)
  }
  const hit = (a, b) =>
    a.x < b.x + b.w + GAP &&
    b.x < a.x + a.w + GAP &&
    a.y < b.y + b.h + GAP &&
    b.y < a.y + a.h + GAP
  const done = avoid ? [avoid] : []
  for (const { key } of PLACED) {
    const s = sizes[key]
    if (!s) continue
    const a = SPOT[key].label
    const r = { w: s.w, h: s.h, x: a.x * W - s.w / 2, y: a.y * H - s.h / 2 }
    fit(r)
    for (let n = 0; n < 12; n++) {
      const o = done.find((d) => hit(r, d))
      if (!o) break
      // The shortest of the four moves that clears `o` once clamped.
      const moves = [
        { x: o.x - GAP - r.w, y: r.y },
        { x: o.x + o.w + GAP, y: r.y },
        { x: r.x, y: o.y - GAP - r.h },
        { x: r.x, y: o.y + o.h + GAP },
      ]
        .map((m) => {
          const c = { ...r, ...m }
          fit(c)
          return c
        })
        .filter((c) => !hit(c, o))
        .sort(
          (p, q) =>
            Math.hypot(p.x - r.x, p.y - r.y) - Math.hypot(q.x - r.x, q.y - r.y),
        )
      if (!moves.length) break
      r.x = moves[0].x
      r.y = moves[0].y
    }
    done.push(r)
    out[key] = r
  }
  return out
}

// A wide pop-up's top never rises above this, so it stays clear of the
// Motion and Sound controls in the panel's top-right corner (about-map.css).
const POP_TOP = 54 // = .amap-pop's top: 54px in about-map.css

// The point on a chip's edge nearest its place, for the leader line.
const nearest = (r, x, y) => ({
  x: clamp(x, r.x, r.x + r.w),
  y: clamp(y, r.y, r.y + r.h),
})

// The campfire's embers: a handful, staggered over one slow loop.
const EMBERS = [
  { dx: -0.6, delay: 0 },
  { dx: 0.4, delay: 0.3 },
  { dx: -0.2, delay: 0.6 },
  { dx: 0.7, delay: 0.9 },
  { dx: -0.8, delay: 1.2 },
  { dx: 0.1, delay: 1.5 },
  { dx: 0.5, delay: 1.8 },
  { dx: -0.4, delay: 2.1 },
  { dx: 0.2, delay: 2.4 },
]

export default function AboutMap({ selected, onSelect }) {
  const narrow = useNarrow()
  // The place in focus: `on` while zoomed in; `key` stays after zooming out,
  // so the spotlight fades away where it was rather than jumping.
  const [view, setView] = useState({ key: null, on: false })
  const [popped, setPopped] = useState(null)
  const [paused, setPaused] = useState(false)
  const [sound, setSound] = useState(soundOn)
  const [idleNote, setIdleNote] = useState('')
  const [box, setBox] = useState(null)
  // The place the reader last picked: nothing looks selected until then.
  const [chosen, setChosen] = useState(null)
  // Whether the speaker was showing when the current focus began: if so it
  // stays (visible, clickable, floating on phones) until that focus closes,
  // even once switched off, so it can be switched back on.
  const [keepSpeaker, setKeepSpeaker] = useState(false)
  const root = useRef(null)
  const popRef = useRef(null)
  const timer = useRef(null)

  useEffect(() => {
    // Back from Releases or Methodology after leaving for it from the map:
    // with sound on, that place answers.
    if (soundOn && ANSWERS.includes(fromIsland) && lastLeft === fromIsland)
      playPlace(fromIsland, { variant: 'return' })
    setFromIsland(null)
    return () => clearTimeout(timer.current)
  }, [])

  // Background music while sound is on and this page is showing: fades in
  // (on Sound on, on arrival, on the tab coming back) and out (on Sound off,
  // on leaving the page, on the tab being hidden).
  useEffect(() => {
    if (!sound) return
    startMusic()
    const onVis = () => {
      if (document.hidden) stopMusic(1)
      else if (soundOn) startMusic()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      stopMusic(1)
    }
  }, [sound])

  const focusKey = view.on ? view.key : null
  // With motion paused or reduced, a place opens without the zoom or the
  // spotlight: the map stays put and its pop-up fades in beside it.
  const calm = paused || reducedMotion()
  const zoomKey = calm ? null : focusKey

  const toggleSound = () => {
    const on = !sound && enableSound()
    if (!on) stopSound()
    watchIdle(on)
    soundOn = on
    setSound(on)
    setIdleNote('')
  }

  // When inactivity turns sound off while this page is showing: the toggle
  // shows off, and the live region below says why.
  useEffect(
    () =>
      onIdle(() => {
        setSound(false)
        setIdleNote('Sound turned off after a minute without activity')
      }),
    [],
  )

  // Measure the panel and every chip; lay the chips out in pixels. Re-run on
  // any size change (panel width, text spacing, font loading).
  useLayoutEffect(() => {
    const el = root.current
    if (!el || narrow || typeof ResizeObserver === 'undefined') return
    const map = el.querySelector('.amap')
    const measure = () => {
      const W = map.clientWidth
      const H = map.clientHeight
      if (!W || !H) return
      const sizes = {}
      for (const b of map.querySelectorAll('.amap-btn')) {
        const tag = b.querySelector('.amap-label')
        sizes[b.dataset.key] = { w: tag.offsetWidth, h: tag.offsetHeight }
      }
      const p = el.querySelector('.amap-ctrls')
      const avoid = p && {
        x: p.offsetLeft,
        y: p.offsetTop,
        w: p.offsetWidth,
        h: p.offsetHeight,
      }
      setBox({ W, H, tags: placeTags(W, H, sizes, avoid) })
    }
    const ro = new ResizeObserver(measure)
    ro.observe(map)
    for (const t of el.querySelectorAll('.amap-label, .amap-ctrls'))
      ro.observe(t)
    measure()
    return () => ro.disconnect()
  }, [narrow])

  // The control for a place: its chip on a wide panel, its list entry on a
  // phone. Focus returns here when the place is closed.
  const ctlFor = (key) =>
    root.current?.querySelector(`[data-ctl][data-key="${key}"]`)

  const close = (returnFocus) => {
    const key = view.key
    clearTimeout(timer.current)
    stopSound() // its sound, if still playing, fades out
    setKeepSpeaker(false)
    setPopped(null)
    setView((v) => ({ ...v, on: false }))
    if (returnFocus && key) ctlFor(key)?.focus()
  }

  // Zoom in on a place (or pan straight to it from another), then open its
  // pop-up once the move has settled — at once when motion is paused or
  // reduced.
  const focusOn = (key) => {
    clearTimeout(timer.current)
    if (!view.on) setKeepSpeaker(sound)
    setPopped(null)
    setView({ key, on: true })
    if (calm) setPopped(key)
    else timer.current = setTimeout(() => setPopped(key), SETTLE)
  }

  // A chip or list entry: a second click on the open place closes it.
  // Its sound plays only when a place opens (or the focus pans to it).
  const choose = (key) => {
    setChosen(key)
    if (focusKey === key) {
      close(false)
      return
    }
    if (sound) playPlace(key)
    focusOn(key)
  }

  // A click on a landmark in the picture: as its chip, except that the place
  // already in focus stays open.
  const spotClick = (key) => {
    if (focusKey !== key) choose(key)
  }

  // A pop-up's link to another page of the site: with motion on, that page
  // slides in from the side the trail leaves by; otherwise a plain link.
  const walk = (e, link, route) => {
    setFromIsland(route)
    if (!canWalk() || paused) return
    e.preventDefault()
    startWalk(link.walk, link.href.slice(1))
  }

  // Esc closes the focus (back to its place), else the open section. A press
  // outside the pop-up and the places closes the focus too.
  useEffect(() => {
    if (!view.on && !selected) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (view.on) close(true)
      else onSelect(null)
    }
    const onDown = (e) => {
      if (!view.on) return
      if (popRef.current?.contains(e.target)) return
      // The places and the Motion and Sound controls never close it.
      if (e.target.closest?.('[data-key], .amap-ctrls')) return
      close(popRef.current?.contains(document.activeElement))
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  })

  // Calm mode on a wide panel: keep the pop-up inside the window. If its
  // bottom would pass the viewport, it moves up, never above its chip's 8px
  // gap (or the panel's top); if there is still not room, it scrolls inside.
  // Its inline changes are undone on cleanup (and before each re-fit on a
  // resize), so switching Motion or resizing never leaves a stale position.
  useLayoutEffect(() => {
    const el = popRef.current
    if (!el || !popped || !calm || narrow) return
    const saved = {
      top: el.style.top,
      bottom: el.style.bottom,
      marginBlock: el.style.marginBlock,
      maxHeight: el.style.maxHeight,
    }
    const restore = () => Object.assign(el.style, saved)
    const fit = () => {
      restore()
      const minTop = parseFloat(el.style.top) || POP_TOP
      const room = window.innerHeight - 8
      const r = el.getBoundingClientRect()
      if (r.bottom <= room) return
      const mapTop = el.offsetParent?.getBoundingClientRect().top ?? 0
      const top = Math.max(minTop, r.top - mapTop - (r.bottom - room))
      el.style.top = `${top}px`
      el.style.bottom = 'auto'
      el.style.marginBlock = '0'
      const space = room - (mapTop + top)
      if (space < r.height) el.style.maxHeight = `${Math.max(120, space)}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => {
      window.removeEventListener('resize', fit)
      restore()
    }
  }, [popped, calm, narrow])

  // Opening a pop-up moves focus into it: the dialog itself, so a screen
  // reader announces its title first.
  useEffect(() => {
    if (popped) popRef.current?.focus()
  }, [popped])

  const crop = narrow ? CROP.narrow : CROP.wide
  const picStyle = narrow
    ? {
        left: pct(-crop.x / crop.w),
        top: pct(-crop.y / crop.h),
        width: pct(1 / crop.w),
        height: pct(1 / crop.h),
      }
    : undefined
  const f = view.key ? framing(view.key, narrow) : null
  const p = view.key ? (SPOT[view.key] ?? null) : null
  const stageStyle =
    f && view.on && !calm
      ? {
          transform: `translate(${pct(f.tx)}, ${pct(f.ty)}) scale(${f.s})`,
          '--amap-s': f.s,
        }
      : { '--amap-s': 1 }
  // The spotlight: an ellipse on the picture that is a circle on screen, at
  // full brightness out to about r and shaded beyond 1.7r.
  const shadeStyle = p?.focus
    ? {
        '--amap-fx': pct(p.focus.x),
        '--amap-fy': pct(p.focus.y),
        '--amap-rx': pct(p.r * 1.7),
        '--amap-ry': pct((p.r * 1.7 * IW) / IH),
      }
    : undefined

  const pop = popped ? (PLACED.find((l) => l.key === popped) ?? null) : null
  // Calm: beside the place as the unzoomed map shows it.
  const pf = !pop
    ? null
    : calm
      ? {
          lx: SPOT[pop.key].x,
          lr: SPOT[pop.key].r,
          side: SPOT[pop.key].x < 0.5 ? 'right' : 'left',
        }
      : framing(pop.key, narrow)
  const popTitle = pop ? (pop.title ?? pop.label) : null

  // Keep the pop-up at least 8px clear of its own chip, when the two would
  // share columns: it then fills the panel's height above or below the chip
  // (about-map.css centres it in whatever top and bottom it is given).
  const clearChip = (key, fr) => {
    const tag = box?.tags[key]
    if (!tag) return {}
    const { W, H } = box
    const pw = Math.min(340, W - 16) // = .amap-pop's width in about-map.css
    const left =
      fr.side === 'right'
        ? Math.max(8, Math.min((fr.lx + fr.lr) * W + 12, W - 8 - pw))
        : W -
          pw -
          Math.max(8, Math.min(W - (fr.lx - fr.lr) * W + 12, W - 8 - pw))
    if (left >= tag.x + tag.w || left + pw <= tag.x) return {}
    return tag.y + tag.h / 2 < H / 2
      ? {
          top: `${Math.max(POP_TOP, tag.y + tag.h + 8)}px`,
          maxHeight: `${H - Math.max(POP_TOP, tag.y + tag.h + 8) - 8}px`,
        }
      : {
          bottom: `${H - tag.y + 8}px`,
          maxHeight: `${tag.y - 8 - POP_TOP}px`,
        }
  }

  const popBody = (key) => {
    if (key === 'publications')
      return (
        <ul className="amap-pop-list">
          {PUBLICATIONS.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )
    if (key === 'releases')
      return (
        <>
          <p className="amap-pop-date">{RELEASE.date}</p>
          <ul className="amap-pop-list">
            <li>{RELEASE.note}</li>
          </ul>
        </>
      )
    return <p className="amap-pop-text">{TEASERS[key]}</p>
  }

  const popup = pop && (
    <div
      key={pop.key}
      ref={popRef}
      id="amap-pop"
      className="amap-pop"
      role="dialog"
      aria-labelledby={pop.title ? undefined : 'amap-pop-title'}
      aria-label={pop.title ? `${pop.label}, ${pop.title}` : pop.label}
      tabIndex={-1}
      data-calm={calm ? 'true' : undefined}
      data-side={narrow || !pf ? undefined : pf.side}
      style={
        narrow || !pf
          ? undefined
          : {
              '--lx': pct(pf.lx),
              '--lr': pct(pf.lr),
              ...clearChip(pop.key, pf),
            }
      }
    >
      <div className="amap-pop-head">
        <h3 className="amap-pop-title" id="amap-pop-title">
          {popTitle}
        </h3>
        <button
          type="button"
          className="amap-close"
          onClick={() => close(true)}
        >
          <span aria-hidden="true">✕</span>
          <span className="sr-only">Close {pop.label}</span>
        </button>
      </div>
      {popBody(pop.key)}
      {(pop.link || pop.more) && (
        <p className="amap-pop-actions">
          {pop.link && (
            <a
              className={pop.more ? 'amap-link' : 'amap-more'}
              href={pop.link.href}
              // Off-site links open in a new tab, and say so.
              target={pop.link.walk ? undefined : '_blank'}
              rel={pop.link.walk ? undefined : 'noopener noreferrer'}
              onClick={
                pop.link.walk ? (e) => walk(e, pop.link, pop.key) : undefined
              }
            >
              {pop.link.text}
              {!pop.link.walk && (
                <span className="sr-only"> (opens in a new tab)</span>
              )}
            </a>
          )}
          {pop.more && (
            <button
              type="button"
              className="amap-more"
              aria-controls={`about-${pop.key}`}
              onClick={() => {
                close(false)
                onSelect(pop.key)
              }}
            >
              {pop.more === true ? 'Read more' : pop.more}
            </button>
          )}
        </p>
      )}
    </div>
  )

  // One place's control: a chip on the sea, or a list entry on phones. Its
  // name starts with its visible text and adds the hint.
  const control = (l, className, inner, name) => (
    <button
      key={l.key}
      type="button"
      className={className}
      data-ctl=""
      data-key={l.key}
      data-state={
        focusKey === l.key ||
        (!focusKey && chosen === l.key && selected === l.key)
          ? 'on'
          : undefined
      }
      aria-label={name}
      aria-expanded={popped === l.key}
      aria-controls={popped === l.key ? 'amap-pop' : undefined}
      onClick={() => choose(l.key)}
      style={
        className === 'amap-btn'
          ? box?.tags[l.key]
            ? {
                left: `${box.tags[l.key].x}px`,
                top: `${box.tags[l.key].y}px`,
              }
            : pos(SPOT[l.key].label)
          : undefined
      }
    >
      {inner}
    </button>
  )

  return (
    <div
      ref={root}
      className="amap-wrap"
      data-layout={narrow ? 'narrow' : 'wide'}
      role="region"
      aria-label="Island map"
    >
      <p className="sr-only" role="status" aria-live="polite">
        {idleNote}
      </p>
      <p className="sr-only">
        Map of the project, drawn as an island. Each place on it opens a short
        note; the same content is in the sections below the map.
      </p>
      <div
        className="amap"
        data-focus={zoomKey ?? undefined}
        data-still={paused ? 'true' : undefined}
        data-ready={box || narrow ? 'true' : undefined}
        style={{ aspectRatio: `${IW * crop.w} / ${IH * crop.h}` }}
      >
        <div className="amap-stage" style={stageStyle}>
          {/* The whole picture, offset and enlarged by the crop (none on
                wide panels); everything inside is placed as a fraction of it. */}
          <div className="amap-pic" style={picStyle}>
            <img
              className="amap-img"
              srcSet={SRCSET}
              sizes={SIZES}
              src={src1920}
              width={IW}
              height={IH}
              alt={MAP_ALT}
              loading="eager"
              decoding="async"
            />
            {/* Decorative layers, zooming with the picture: the spotlight's
                shade, the lighthouse lamp's slow breath, and the small effect
                of the place in focus. */}
            <div className="amap-fx" aria-hidden="true">
              <span className="amap-shade" style={shadeStyle} />
              {SPOT.releases?.lamp && (
                <span className="amap-lamp" style={pos(SPOT.releases.lamp)} />
              )}
              {SPOT.methodology?.fx && (
                <span className="amap-glow" style={pos(SPOT.methodology.fx)} />
              )}
              {SPOT.author?.fx && (
                <span className="amap-embers" style={pos(SPOT.author.fx)}>
                  {EMBERS.map((m, i) => (
                    <i
                      key={i}
                      style={{ '--dx': m.dx, animationDelay: `${m.delay}s` }}
                    />
                  ))}
                </span>
              )}
            </div>
            {/* The landmarks themselves, for pointing: a hit area over each,
                marked by a dot (or a numbered pin on phones). They zoom with
                the picture, so they stay on their landmarks. Pointer only and
                never focusable; the chips, or the list on phones, are the way
                in for keyboards and screen readers. */}
            <div className="amap-spots" aria-hidden="true">
              {PLACED.map((l, i) => (
                <span
                  key={l.key}
                  aria-hidden="true"
                  className="amap-spot"
                  data-key={l.key}
                  data-state={focusKey === l.key ? 'on' : undefined}
                  style={{
                    left: pct(SPOT[l.key].x),
                    top: pct(SPOT[l.key].y),
                    '--r': SPOT[l.key].r,
                  }}
                  onClick={() => spotClick(l.key)}
                >
                  {narrow ? (
                    <span className="amap-mark amap-pin">{i + 1}</span>
                  ) : (
                    <span className="amap-mark amap-dot" />
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>

        {!narrow && box && (
          <svg
            className="amap-leaders"
            viewBox={`0 0 ${box.W} ${box.H}`}
            aria-hidden="true"
            focusable="false"
          >
            {PLACED.map(({ key }) => {
              const r = box.tags[key]
              if (!r) return null
              const x = SPOT[key].x * box.W
              const y = SPOT[key].y * box.H
              const e = nearest(r, x, y)
              if (Math.hypot(e.x - x, e.y - y) < 10) return null
              return <line key={key} x1={e.x} y1={e.y} x2={x} y2={y} />
            })}
          </svg>
        )}

        {!narrow && (
          <nav className="amap-nav" aria-label="About sections">
            {PLACED.map((l) =>
              control(
                l,
                'amap-btn',
                <span className="amap-label">{l.label}</span>,
                `${l.label}: ${l.hint}`,
              ),
            )}
          </nav>
        )}

        {!narrow && popup}
      </div>

      {narrow && popup}

      {/* The page's main action, directly under the map. */}
      <p className="amap-go">
        <a
          className="amap-cta"
          href="#/"
          onClick={(e) => {
            setFromIsland('dashboard')
            e.preventDefault()
            toDashboard(calm)
          }}
        >
          View dashboard
        </a>
      </p>

      {narrow && (
        <nav aria-label="About sections">
          <ol className="amap-list">
            {PLACED.map((l, i) => (
              <li key={l.key}>
                {control(
                  l,
                  'amap-item',
                  <>
                    <span className="amap-num">{i + 1}</span> {l.label}
                  </>,
                  `${i + 1} ${l.label}: ${l.hint}`,
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}

      {/* Motion steps aside while a place is in focus; so does Sound
            when it is off. With sound on the speaker stays, so the music
            can always be stopped. */}
      <div className="amap-ctrls">
        {/* WCAG 2.2.2: the map's motion can be stopped. */}
        <button
          type="button"
          className="amap-ctl amap-pause"
          {...asideWhile(zoomKey)}
          aria-label="Motion"
          aria-pressed={!paused}
          title={paused ? 'Play motion' : 'Pause motion'}
          onClick={() => setPaused(!paused)}
        >
          <Icon name={paused ? 'motionOff' : 'motionOn'} />
        </button>
        {/* Off by default; nothing plays until the reader turns it on. */}
        <button
          type="button"
          className="amap-ctl amap-sound"
          data-float={
            narrow && (sound || (keepSpeaker && focusKey)) ? 'true' : undefined
          }
          {...asideWhile(zoomKey && !sound && !keepSpeaker)}
          aria-label="Sound"
          aria-pressed={sound}
          title={sound ? 'Turn sound off' : 'Turn sound on'}
          onClick={toggleSound}
        >
          <Icon name={sound ? 'soundOn' : 'soundOff'} />
        </button>
      </div>
    </div>
  )
}
