import { useState } from 'react'
import {
  FAME, OLDER, OLDER_THAN, RATINGS, RUNTIMES, decadeLabel, matches, searchPeople,
} from '../lib/filters.js'
import { genreColor } from '../lib/genreColor.js'

const COMMON = [
  'Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Drama', 'Horror', 'Romance', 'Sci-Fi', 'Thriller',
]

function Choice({ active, onClick, children, ...rest }) {
  return (
    <button type="button" className={`chip ${active ? 'active' : ''}`} aria-pressed={active} onClick={onClick} {...rest}>
      {children}
    </button>
  )
}

function Question({ title, hint, children }) {
  return (
    <fieldset className="question">
      <legend>
        {title} {hint && <small>{hint}</small>}
      </legend>
      <div className="chips">{children}</div>
    </fieldset>
  )
}

function PersonField({ people, person, name, onChange }) {
  const [text, setText] = useState('')
  const suggestions = searchPeople(people, text)

  if (person) {
    return (
      <Choice active onClick={() => onChange('')} aria-label={`Remove ${name}`}>
        {name} ✕
      </Choice>
    )
  }
  const nobody = text.trim().length >= 2 && !suggestions.length
  return (
    <div className="person">
      <input
        type="search"
        value={text}
        placeholder="Actor or director…"
        aria-label="Actor or director"
        onChange={(e) => setText(e.target.value)}
      />
      {nobody && <p className="nobody" role="status">No one by that name in these films.</p>}
      {suggestions.length > 0 && (
        <ul>
          {suggestions.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => { onChange(p.id); setText('') }}>
                {p.name} <small>{p.known}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Filters({ filters, onChange, movies, genres, decades, people, nameOf }) {
  const [allGenres, setAllGenres] = useState(false)
  const set = (patch) => onChange({ ...filters, ...patch })
  const toggleGenre = (g) =>
    set({ genres: filters.genres.includes(g) ? filters.genres.filter((x) => x !== g) : [...filters.genres, g] })

  // Genres that would leave nothing to choose from are greyed out.
  const possible = new Set()
  for (const movie of movies) {
    if (matches(movie, filters)) movie.genres.forEach((g) => possible.add(g))
  }

  // A chosen genre stays in view when the list is folded.
  const listed = allGenres ? genres : genres.filter((g) => COMMON.includes(g) || filters.genres.includes(g))
  // A link can name a genre that is not offered; it still needs a button to remove it.
  const visible = [...listed, ...filters.genres.filter((g) => !genres.includes(g))]
  const recent = decades.filter((d) => d >= OLDER_THAN)
  // An older decade can still arrive from a shared link.
  if (filters.decade !== null && filters.decade !== OLDER && filters.decade < OLDER_THAN) recent.unshift(filters.decade)

  return (
    <div className="filters">
      <Question title="What kind of film?" hint="pick several to combine them">
        {visible.map((g) => {
          const active = filters.genres.includes(g)
          return (
            <Choice key={g} active={active} disabled={!active && !possible.has(g)}
              onClick={() => toggleGenre(g)} style={{ '--genre': genreColor(g) }}>
              {g}
            </Choice>
          )
        })}
        {genres.length > listed.length || allGenres ? (
          <button type="button" className="link" aria-expanded={allGenres} onClick={() => setAllGenres(!allGenres)}>
            {allGenres ? 'Fewer' : 'More genres'}
          </button>
        ) : null}
      </Question>

      <Question title="From when?">
        <Choice active={filters.decade === null} onClick={() => set({ decade: null })}>Any</Choice>
        <Choice active={filters.decade === OLDER} onClick={() => set({ decade: OLDER })}>{decadeLabel(OLDER)}</Choice>
        {recent.map((d) => (
          <Choice key={d} active={filters.decade === d} onClick={() => set({ decade: d })}>{decadeLabel(d)}</Choice>
        ))}
      </Question>

      <Question title="How long have you got?">
        <Choice active={filters.runtime === null} onClick={() => set({ runtime: null })}>Any</Choice>
        {Object.entries(RUNTIMES).map(([key, r]) => (
          <Choice key={key} active={filters.runtime === key} onClick={() => set({ runtime: key })}>{r.label}</Choice>
        ))}
      </Question>

      <Question title="How good must it be?" hint="IMDb rating">
        {RATINGS.map((r) => (
          <Choice key={r} active={filters.rating === r} onClick={() => set({ rating: r })}>
            {r === 0 ? 'Any' : `★ ${r}+`}
          </Choice>
        ))}
      </Question>

      <Question title="Well known or a discovery?">
        <Choice active={filters.fame === null} onClick={() => set({ fame: null })}>Either</Choice>
        {Object.entries(FAME).map(([key, f]) => (
          <Choice key={key} active={filters.fame === key} onClick={() => set({ fame: key })}>{f.label}</Choice>
        ))}
      </Question>

      <Question title="Anyone in particular?">
        <PersonField people={people} person={filters.person} name={nameOf(filters.person)} onChange={(person) => set({ person })} />
      </Question>
    </div>
  )
}
