import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import Details from './components/Details.jsx'
import Filters from './components/Filters.jsx'
import OneSheet from './components/OneSheet.jsx'
import { Decided, Film, Start } from './components/Tonight.jsx'
import { DEFAULT_FILTERS, describeFilters, filterMovies, liftLimits, peopleIn, pickSeveral } from './lib/filters.js'
import { EASY } from './lib/moods.js'
import { readUrl, writeUrl } from './lib/url.js'
import { readStored, useStored, writeStored } from './lib/useStored.js'
import { fromEntry, parseImport, toEntry } from './lib/watchlist.js'

// How many times "Not this" is answered before it suggests another mood
// instead, so that nobody ends up re-rolling all evening.
const LIMIT = 3

function useCatalogue() {
  const [state, setState] = useState({ movies: null, failed: false })
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}movies.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((data) => {
        // A file built before people were kept by id has no `people`.
        if (!data.people) throw new Error('out of date')
        const credit = (id) => ({ id, name: data.people[id] })
        const movies = data.movies.map((m) => ({
          ...m,
          directors: m.directors.map(credit),
          cast: m.cast.map(credit),
        }))
        setState({ movies, failed: false })
      })
      .catch(() => setState({ movies: null, failed: true }))
  }, [])
  return state
}

export default function App() {
  const { movies, failed } = useCatalogue()

  if (failed) {
    return (
      <div className="notice">
        <h1>No up-to-date film catalogue</h1>
        <p>Build it, then reload this page:</p>
        <pre>npm run catalogue</pre>
      </div>
    )
  }
  if (!movies) return <div className="notice"><p>Loading the catalogue…</p></div>
  return <Chooser movies={movies} />
}

const today = () => new Date().toLocaleDateString('en-CA') // 2026-12-21

function Chooser({ movies }) {
  const [initial] = useState(() => readUrl(window.location.search, readStored('filters', null)))
  const [filters, setFilters] = useState(initial.filters)
  const [view, setView] = useState(initial.view)
  const [tuning, setTuning] = useState(false)

  const [watchlist, setWatchlist] = useStored('watchlist', {})
  const [seenIds, setSeenIds] = useStored('seen', [])
  const seen = useMemo(() => new Set(seenIds), [seenIds])
  const [tonight, setTonight] = useStored('tonight', null) // the film chosen today

  const [pickId, setPickId] = useState(null)
  const [source, setSource] = useState('filters') // where suggestions come from: the answers, or the saved list
  const [trail, setTrail] = useState([]) // films shown before this one, newest last
  const [offered, setOffered] = useState(() => new Set())
  const [rejects, setRejects] = useState(0)
  const [note, setNote] = useState('')

  const [openId, setOpenId] = useState(() => window.history.state?.film ?? null)
  const [held, setHeld] = useState(null) // last film changed from its details
  const [message, setMessage] = useState('')
  const importRef = useRef(null)

  const byId = useMemo(() => new Map(movies.map((m) => [m.id, m])), [movies])
  const people = useMemo(() => peopleIn(movies), [movies])
  const names = useMemo(() => new Map(people.map((p) => [p.id, p.name])), [people])
  const nameOf = (id) => names.get(id) ?? 'someone not in the catalogue'
  const genres = useMemo(
    // "News" covers a handful of documentaries and is not something to be in the mood for.
    () => [...new Set(movies.flatMap((m) => m.genres))].filter((g) => g !== 'News').sort(),
    [movies],
  )
  const decades = useMemo(
    () => [...new Set(movies.map((m) => Math.floor(m.year / 10) * 10))].sort((a, b) => a - b),
    [movies],
  )
  const matching = useMemo(() => filterMovies(movies, filters), [movies, filters])
  const unseenCount = matching.filter((m) => !seen.has(m.id)).length

  const saved = useMemo(
    () =>
      Object.values(watchlist)
        .sort((a, b) => b.added_at - a.added_at)
        .map((entry) => byId.get(entry.tconst) ?? fromEntry(entry)),
    [watchlist, byId],
  )
  const savedPool = saved.filter((m) => byId.has(m.id))
  const pool = source === 'saved' ? savedPool : matching

  const pick = pickId ? byId.get(pickId) : null
  const chosen = tonight?.day === today() ? byId.get(tonight.id) : null

  useEffect(() => writeStored('filters', filters), [filters])
  useEffect(() => {
    window.history.replaceState(window.history.state, '', writeUrl({ filters, view }))
  }, [filters, view])

  // Back and forward move between screens and open or close a film.
  useEffect(() => {
    const restore = (event) => {
      setView(readUrl(window.location.search, null).view)
      setOpenId(event.state?.film ?? null)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  const goTo = (next) => {
    if (next !== view) window.history.pushState(null, '', writeUrl({ filters, view: next }))
    setView(next)
  }

  const openFilm = (id) => {
    window.history.pushState({ film: id }, '')
    setOpenId(id)
  }

  const closeFilm = () => {
    if (window.history.state?.film) window.history.back()
    else setOpenId(null)
  }

  // ── Choosing ──────────────────────────────────────

  // A fresh search among `candidates`: one film, with the count of "Not this" back at zero.
  const startRound = (candidates, from) => {
    const [next] = pickSeveral(candidates, 1, { seen, offered: new Set() })
    setSource(from)
    setRejects(0)
    setTrail([])
    setTuning(false)
    setOffered(new Set(next ? [next.id] : []))
    setPickId(next?.id ?? null)
    setNote(
      next
        ? ''
        : from === 'saved'
          ? 'Everything you saved has been seen. Save something new first.'
          : 'Nothing fits all of that. Try another mood, or loosen the fine-tuning.',
    )
  }

  const chooseMood = (mood) => {
    setFilters(mood.filters)
    startRound(filterMovies(movies, mood.filters), 'filters')
  }

  const surprise = () => chooseMood({ filters: EASY })

  // The next film, other than this one.
  const advance = (seenNow) => {
    const [next] = pickSeveral(pool.filter((m) => m.id !== pickId), 1, { seen: seenNow, offered })
    setTrail([...trail, pickId])
    if (next) {
      setPickId(next.id)
      setOffered(new Set(offered).add(next.id))
    } else {
      setPickId(null)
      setNote('That is everything that fits. Try another mood.')
    }
  }

  const notThis = () => {
    if (rejects + 1 >= LIMIT) {
      setTrail([...trail, pickId])
      setPickId(null)
      setRejects(0)
      setNote('Not feeling any of these? Pick a different mood.')
      return
    }
    setRejects(rejects + 1)
    advance(seen)
  }

  const seenIt = () => {
    toggleSeen(pickId)
    if (!seen.has(pickId)) advance(new Set(seen).add(pickId))
  }

  const previous = () => {
    setPickId(trail.at(-1))
    setTrail(trail.slice(0, -1))
    setRejects(Math.max(0, rejects - 1))
  }

  // The fine-tuning shows every limit it applies, so the hidden ones go when it opens.
  const toggleTuning = () => {
    if (!tuning) setFilters(liftLimits)
    setTuning(!tuning)
  }

  const changeMood = () => {
    setPickId(null)
    setRejects(0)
    setNote('')
  }

  const startOver = () => {
    setTonight(null)
    changeMood()
    setTrail([])
    setOffered(new Set())
  }

  const toggleSaved = (movie) =>
    setWatchlist((list) => {
      const next = { ...list }
      if (next[movie.id]) delete next[movie.id]
      else next[movie.id] = movie.entry ?? toEntry(movie)
      return next
    })

  const toggleSeen = (id) =>
    setSeenIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const pickFromSaved = () => {
    setTonight(null)
    goTo('pick')
    startRound(savedPool, 'saved')
  }

  const opened =
    openId &&
    (byId.get(openId) ?? saved.find((m) => m.id === openId) ?? (held?.id === openId ? held : null))

  // ── Small helpers ─────────────────────────────────

  const flash = (text) => {
    setMessage(text)
    setTimeout(() => setMessage(''), 3000)
  }

  // The clipboard does not exist on a page served over plain http.
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      flash('Link copied')
    } catch {
      flash('Could not copy. Copy the address bar instead.')
    }
  }

  const exportWatchlist = () => {
    const blob = new Blob([JSON.stringify(Object.values(watchlist), null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'cinematch-watchlist.json'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const importWatchlist = async (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    try {
      const entries = parseImport(await file.text())
      setWatchlist((list) => ({
        ...Object.fromEntries(entries.map((e) => [e.tconst, { added_at: Date.now(), ...e }])),
        ...list,
      }))
      flash(`Imported ${entries.length} titles`)
    } catch {
      flash('That file is not a watchlist export')
    }
  }

  const answered = JSON.stringify(liftLimits(filters)) !== JSON.stringify(DEFAULT_FILTERS)

  return (
    <>
      <header className="header">
        <button type="button" className="logo" onClick={() => goTo('pick')}>
          CINE<em>MATCH</em>
        </button>
        <nav>
          {[['pick', 'Tonight'], ['watchlist', `Saved ${saved.length || ''}`]].map(([key, label]) => (
            <button type="button" key={key} className={view === key ? 'active' : ''}
              aria-current={view === key ? 'page' : undefined} onClick={() => goTo(key)}>
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className={view === 'pick' ? 'narrow' : 'wide'}>
        {view === 'pick' && chosen && <Decided movie={chosen} onStartOver={startOver} />}

        {view === 'pick' && !chosen && pick && (
          <Film
            movie={pick}
            saved={!!watchlist[pick.id]}
            seen={seen.has(pick.id)}
            canGoBack={trail.length > 0}
            onWatch={() => setTonight({ id: pick.id, day: today() })}
            onNot={notThis}
            onSeen={seenIt}
            onSave={() => toggleSaved(pick)}
            onBack={previous}
            onChangeMood={changeMood}
          />
        )}

        {view === 'pick' && !chosen && !pick && (
          <Start
            note={note}
            tuning={tuning}
            onTune={toggleTuning}
            summary={answered ? describeFilters(filters, nameOf).join(' · ') : ''}
            onMood={chooseMood}
            onSurprise={surprise}
          >
            <Filters filters={filters} onChange={setFilters} movies={movies}
              genres={genres} decades={decades} people={people} nameOf={nameOf} />
            <div className="filter-actions">
              <button type="button" className="link" onClick={() => setFilters(DEFAULT_FILTERS)}>Reset</button>
              <button type="button" className="link" onClick={share}>Share these answers</button>
              {seenIds.length > 0 && (
                <button type="button" className="link" onClick={() => setSeenIds([])}>
                  Forget {seenIds.length} seen
                </button>
              )}
            </div>
            <button type="button" className="suggest find" disabled={!unseenCount}
              onClick={() => startRound(matching, 'filters')}>
              Find me a film
            </button>
            <p className="count">{unseenCount.toLocaleString()} {unseenCount === 1 ? 'film fits' : 'films fit'}</p>
          </Start>
        )}

        {view === 'watchlist' && (
          <section className="saved">
            <div className="toolbar">
              <button type="button" className="button primary" onClick={pickFromSaved}
                disabled={!savedPool.some((m) => !seen.has(m.id))}>
                Pick one for me
              </button>
              <button type="button" className="button" onClick={exportWatchlist} disabled={!saved.length}>Export</button>
              <button type="button" className="button" onClick={() => importRef.current.click()}>Import</button>
              <input ref={importRef} type="file" accept=".json" hidden onChange={importWatchlist} />
              <span className="count">{saved.length} saved</span>
            </div>

            {!saved.length && (
              <p className="empty">Nothing saved yet. Press “Save for later” on a film and it lands here.</p>
            )}

            <ul className="grid">
              {saved.map((m) => (
                <li key={m.id} className={seen.has(m.id) ? 'seen' : ''}>
                  <button type="button" className="sheet-button" onClick={() => openFilm(m.id)}>
                    <OneSheet movie={m} small />
                  </button>
                  <div className="card-line">
                    <span>
                      {m.rating !== null && `★ ${m.rating.toFixed(1)}`}
                      {m.runtime && ` · ${m.runtime} min`}
                      {seen.has(m.id) && ' · seen'}
                    </span>
                    <button type="button" className="heart" onClick={() => toggleSaved(m)}
                      aria-pressed={!!watchlist[m.id]} aria-label={`Remove ${m.title} from saved`}>
                      {watchlist[m.id] ? '♥' : '♡'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer>
        Information courtesy of IMDb (<a href="https://www.imdb.com">https://www.imdb.com</a>). Used with
        permission. For personal, non-commercial use.
      </footer>

      {message && <div className="toast" role="status">{message}</div>}

      {opened && (
        <Details
          key={opened.id}
          movie={opened}
          saved={!!watchlist[opened.id]}
          seen={seen.has(opened.id)}
          onSave={() => {
            setHeld(opened)
            toggleSaved(opened)
          }}
          onSeen={() => toggleSeen(opened.id)}
          onClose={closeFilm}
        />
      )}
    </>
  )
}
