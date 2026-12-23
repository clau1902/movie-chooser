import { DEFAULT_FILTERS, FAME, OLDER, RATINGS, RUNTIMES } from './filters.js'

const FILTER_KEYS = ['genres', 'decade', 'runtime', 'rating', 'fame', 'person_id', 'without', 'since']
const PERSON_ID = /^nm\d+$/
const personId = (value) => (typeof value === 'string' && PERSON_ID.test(value) ? value : '')
const names = (value) => (Array.isArray(value) ? value.filter((g) => typeof g === 'string' && g) : [])

// Anything read from a URL or from storage may be stale or hand-edited.
export function cleanFilters(raw) {
  const f = raw && typeof raw === 'object' ? raw : {}
  return {
    genres: names(f.genres),
    decade: f.decade === OLDER || (Number.isInteger(f.decade) && f.decade > 0) ? f.decade : null,
    runtime: Object.hasOwn(RUNTIMES, f.runtime) ? f.runtime : null,
    rating: RATINGS.includes(f.rating) ? f.rating : DEFAULT_FILTERS.rating,
    fame: Object.hasOwn(FAME, f.fame) ? f.fame : null,
    person: personId(f.person),
    without: names(f.without),
    since: Number.isInteger(f.since) && f.since > 0 ? f.since : null,
  }
}

// Also understands links shared from earlier versions of the app. Their
// browsing screens no longer exist, so those links open the chooser.
export function readUrl(search, stored) {
  const p = new URLSearchParams(search)
  const shared = FILTER_KEYS.some((key) => p.has(key))
  const filters = shared
    ? cleanFilters({
        genres: p.get('genres')?.split(','),
        decade: p.get('decade') === OLDER ? OLDER : Number(p.get('decade')),
        runtime: p.get('runtime'),
        // Current links always carry it. The old version left out "Any".
        rating: Number(p.get('rating') ?? 0),
        fame: p.get('fame'),
        person: p.get('person_id'),
        without: p.get('without')?.split(','),
        since: Number(p.get('since')),
      })
    : cleanFilters(stored)
  return { filters, view: p.get('view') === 'watchlist' ? 'watchlist' : 'pick' }
}

export function writeUrl({ filters, view }) {
  const p = new URLSearchParams()
  if (view !== 'pick') p.set('view', view)
  if (filters.genres.length) p.set('genres', filters.genres.join(','))
  if (filters.decade !== null) p.set('decade', filters.decade)
  if (filters.runtime !== null) p.set('runtime', filters.runtime)
  // Always written, so a shared link does not pick up the recipient's own setting.
  p.set('rating', filters.rating)
  if (filters.fame !== null) p.set('fame', filters.fame)
  if (filters.person) p.set('person_id', filters.person)
  if (filters.without.length) p.set('without', filters.without.join(','))
  if (filters.since !== null) p.set('since', filters.since)
  return `?${p}`
}
