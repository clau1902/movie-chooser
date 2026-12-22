import { FAME, OLDER_THAN } from './filters.js'

const people = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 0 })

export const duration = (minutes) => `${Math.floor(minutes / 60)}h ${minutes % 60}m`

// A line to say yes or no to quickly: what kind of film it is, and who rates it.
export function why(movie) {
  const label = FAME.hits.test(movie)
    ? 'Crowd favourite'
    : FAME.gems.test(movie)
      ? 'Hidden gem'
      : movie.year !== null && movie.year < OLDER_THAN
        ? 'A classic'
        : null
  const rated =
    movie.rating !== null && movie.votes !== null
      ? `Rated ${movie.rating.toFixed(1)} by ${people.format(movie.votes)} people`
      : null
  return [label, rated].filter(Boolean).join(' · ')
}

export const facts = (movie) =>
  [movie.year, movie.runtime && duration(movie.runtime), movie.genres.join(', ')].filter(Boolean).join(' · ')
