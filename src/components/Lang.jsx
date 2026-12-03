import { langSegments, translationFor } from '../data.js'

// Renders a possibly-multilingual string.
//
// Where data/translations.json has an entry for a Japanese / Chinese / Korean
// run, the English is shown and the original follows in parentheses, marked
// aria-hidden so it is visible for the record but never voiced — a screen
// reader hears only the English. Where there is no entry, the original is shown
// with a correct `lang` so at least it is pronounced in the right language
// rather than read as English.
//
// The segmenting, parenthesis tracking and spacing live in langSegments()
// (src/data.js), shared with the static institution pages so both render the
// same reviewed text the same way.
//
// A string with no CJK renders as plain text with no wrapper elements.
// translate={false} marks the script without translating it: for names
// (publisher labels), which are shown as written.
export default function Lang({ children, translate = true }) {
  const segs = langSegments(
    children,
    translate ? translationFor : () => undefined,
  )
  if (segs.length === 1 && !segs[0].lang) return segs[0].text

  return (
    <>
      {segs.map((s, i) => {
        const glue = s.space ? ' ' : ''
        if (!s.lang) return glue + s.text
        if (!s.en) {
          return (
            <span key={i} lang={s.lang}>
              {s.text}
            </span>
          )
        }
        return (
          <span key={i}>
            {glue}
            {s.en}{' '}
            <span className="orig" lang={s.lang} aria-hidden="true">
              {s.nested ? s.text : `(${s.text})`}
            </span>
          </span>
        )
      })}
    </>
  )
}
