// Entries keep the field names the previous version saved, so an existing
// watchlist (in the browser or as an exported file) still loads.

export const toEntry = (movie, now = Date.now()) => ({
  tconst: movie.id,
  primary_title: movie.title,
  start_year: movie.year,
  runtime_minutes: movie.runtime,
  genres: movie.genres.join(','),
  average_rating: movie.rating,
  num_votes: movie.votes,
  added_at: now,
})

// For saved titles that are not in the catalogue (old series, for example).
// The file or storage they came from may be damaged, so each field is checked.
const number = (value) => (Number.isFinite(value) ? value : null)

export const fromEntry = (entry) => ({
  id: entry.tconst,
  title: String(entry.primary_title),
  year: number(entry.start_year),
  runtime: number(entry.runtime_minutes),
  genres: typeof entry.genres === 'string' && entry.genres ? entry.genres.split(',') : [],
  rating: number(entry.average_rating),
  votes: number(entry.num_votes),
  directors: [],
  cast: [],
  entry, // so that removing and saving again loses nothing
})

const isEntry = (e) =>
  typeof e?.tconst === 'string' && /^tt\d+$/.test(e.tconst) && typeof e.primary_title === 'string'

export function parseImport(text) {
  const items = JSON.parse(text)
  if (!Array.isArray(items)) throw new Error('not a watchlist')
  const valid = items.filter(isEntry)
  if (items.length && !valid.length) throw new Error('not a watchlist')
  return valid
}
