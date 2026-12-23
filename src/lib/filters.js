export const RUNTIMES = {
  short: { label: 'Under 90 min', min: 0, max: 89 },
  mid: { label: '90–150 min', min: 90, max: 150 },
  long: { label: 'Over 150 min', min: 151, max: Infinity },
}

export const FAME = {
  hits: { label: 'Crowd favourites', test: (m) => m.votes >= 200_000 },
  gems: { label: 'Hidden gems', test: (m) => m.votes < 50_000 && m.rating >= 7 },
}

export const RATINGS = [0, 6, 7, 7.5, 8]

// The oldest decades are offered as one answer.
export const OLDER = 'older'
export const OLDER_THAN = 1970
export const decadeLabel = (decade) => (decade === OLDER ? `Before ${OLDER_THAN}` : `${decade}s`)

export const DEFAULT_FILTERS = {
  genres: [],
  decade: null,
  runtime: null,
  rating: 6,
  fame: null,
  person: '',
  // Set by the one-tap choices only; opening the fine-tuning lifts them.
  without: [],
  since: null,
}

export const liftLimits = (filters) => ({ ...filters, without: [], since: null })

export function matches(movie, filters) {
  const { genres, decade, runtime, rating, fame, person, without, since } = filters
  if (!genres.every((g) => movie.genres.includes(g))) return false
  if (without.some((g) => movie.genres.includes(g))) return false
  if (since !== null && movie.year < since) return false
  if (decade === OLDER) {
    if (movie.year >= OLDER_THAN) return false
  } else if (decade !== null && Math.floor(movie.year / 10) * 10 !== decade) return false
  if (runtime !== null) {
    const { min, max } = RUNTIMES[runtime]
    if (movie.runtime < min || movie.runtime > max) return false
  }
  if (movie.rating < rating) return false
  if (fame !== null && !FAME[fame].test(movie)) return false
  if (person && ![...movie.directors, ...movie.cast].some((p) => p.id === person)) return false
  return true
}

// The answers currently narrowing the list, in words.
export function describeFilters({ genres, decade, runtime, rating, fame, person }, nameOf = (id) => id) {
  return [
    ...genres,
    decade !== null && decadeLabel(decade),
    runtime !== null && RUNTIMES[runtime].label,
    rating > 0 && `★ ${rating}+`,
    fame !== null && FAME[fame].label,
    person && nameOf(person),
  ].filter(Boolean)
}

export const filterMovies = (movies, filters) => movies.filter((m) => matches(m, filters))

// Picks up to `count` different films at random, never one already seen. Films
// not offered yet come first, then earlier offers, and those on screen only when
// there is nothing else.
export function pickSeveral(candidates, count, { seen, offered, showing = new Set() }, random = Math.random) {
  const unseen = candidates.filter((m) => !seen.has(m.id))
  const pools = [
    unseen.filter((m) => !offered.has(m.id) && !showing.has(m.id)),
    unseen.filter((m) => offered.has(m.id) && !showing.has(m.id)),
    unseen.filter((m) => showing.has(m.id)),
  ]
  const chosen = []
  for (const pool of pools) {
    while (chosen.length < count && pool.length) {
      chosen.push(...pool.splice(Math.floor(random() * pool.length), 1))
    }
  }
  return chosen
}

const fold = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function searchPeople(people, query, limit = 8) {
  const needle = fold(query.trim())
  if (needle.length < 2) return []
  return people.filter((p) => fold(p.name).includes(needle)).slice(0, limit)
}

// Everyone in the catalogue, most prolific first. Each person comes with their
// best-known film, which tells apart two people who share a name.
export function peopleIn(movies) {
  const found = new Map()
  for (const movie of movies) {
    const credited = new Map([...movie.directors, ...movie.cast].map((p) => [p.id, p]))
    for (const { id, name } of credited.values()) {
      const entry = found.get(id) ?? { id, name, count: 0, known: movie }
      entry.count += 1
      if (movie.votes > entry.known.votes) entry.known = movie
      found.set(id, entry)
    }
  }
  return [...found.values()]
    .sort((a, b) => b.count - a.count)
    .map(({ id, name, known }) => ({ id, name, known: `${known.title} (${known.year})` }))
}
