import { useEffect, useRef } from 'react'

// Top bar: identity, the two distinct timestamps, and the page nav.
// `refreshed` is the newest dated public item across all rows — a monitor signal
// or a curated event, whichever is newer. Neither timestamp implies every
// institution was checked through that date.
export default function Header({ route, onNavigate, refreshed, reviewed }) {
  // WCAG 2.4.11 (Focus Not Obscured): the sticky header is ~100–150px tall, and
  // Shift+Tab up the page left focused controls hidden under it. Publish its live
  // height as --header-h, which styles.css uses for scroll-padding-top; 0 when the
  // header is not sticky (the mobile view), so nothing is padded there.
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    const root = document.documentElement
    const publish = () => {
      const sticky = getComputedStyle(el).position === 'sticky'
      root.style.setProperty(
        '--header-h',
        `${sticky ? Math.ceil(el.getBoundingClientRect().height) : 0}px`,
      )
    }
    publish()
    const ro = new ResizeObserver(publish)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--header-h')
    }
  }, [])
  // The brand links home. It is the page's <h1> everywhere except on the home
  // page, whose own headline is the <h1> there.
  const Title = route === 'home' ? 'p' : 'h1'
  return (
    <header className="site-header" ref={ref}>
      <div className="header-top">
        <div className="brand">
          <span className="brand-mark">◢</span>
          <div>
            <Title className="brand-title">
              <a
                className="brand-link"
                href="#/"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return
                  e.preventDefault()
                  onNavigate('home')
                }}
              >
                AI Adoption in Finance
              </a>
            </Title>
            <p className="brand-sub">
              Where institutional investors sit on AI adoption — by stage, from
              public sources.
            </p>
          </div>
        </div>
        <nav className="nav">
          <button
            type="button"
            className="nav-link"
            data-active={route === 'home'}
            aria-current={route === 'home' ? 'page' : undefined}
            onClick={() => onNavigate('home')}
          >
            Home
          </button>
          <button
            type="button"
            className="nav-link"
            data-active={route === 'dashboard'}
            aria-current={route === 'dashboard' ? 'page' : undefined}
            onClick={() => onNavigate('dashboard')}
          >
            Dashboard
          </button>
          <button
            type="button"
            className="nav-link"
            data-active={route === 'methodology'}
            aria-current={route === 'methodology' ? 'page' : undefined}
            onClick={() => onNavigate('methodology')}
          >
            Methodology
          </button>
          <button
            type="button"
            className="nav-link"
            data-active={route === 'releases'}
            aria-current={route === 'releases' ? 'page' : undefined}
            onClick={() => onNavigate('releases')}
          >
            Releases
          </button>
          <button
            type="button"
            className="nav-link"
            data-active={route === 'about'}
            aria-current={route === 'about' ? 'page' : undefined}
            onClick={() => onNavigate('about')}
          >
            About
          </button>
        </nav>
      </div>

      <div className="header-stamps">
        <span className="stamp">
          <span className="stamp-dot" data-kind="auto" aria-hidden="true" />
          Newest evidence <span className="stamp-val">{refreshed || '—'}</span>
          <span className="sr-only">
            {' '}
            — date of the newest dated public source across all rows
          </span>
        </span>
        <span className="stamp">
          <span className="stamp-dot" data-kind="human" aria-hidden="true" />
          Latest institution review{' '}
          <span className="stamp-val">{reviewed || '—'}</span>
          <span className="sr-only">
            {' '}
            — newest human review date across all rows
          </span>
        </span>
        <span className="stamp">
          <span className="stamp-dot" data-kind="human" aria-hidden="true" />
          Classifications curated from public sources
        </span>
      </div>
    </header>
  )
}
