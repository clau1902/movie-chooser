import { genreColor } from '../lib/genreColor.js'

// The catalogue has no artwork, so each film is typeset as its own poster.
export default function OneSheet({ movie, small, billed = 4 }) {
  const length = movie.title.length > 34 ? 'long' : movie.title.length > 16 ? 'medium' : 'short'
  return (
    <div className={`sheet ${small ? 'sheet-small' : ''}`} style={{ '--genre': genreColor(movie.genres[0]) }}>
      <span className="sheet-year">{movie.year}</span>
      <span className={`sheet-title ${length}`}>{movie.title}</span>
      {!small && (
        <span className="sheet-billing">
          {movie.directors.length > 0 && (
            <span>
              <i>Directed by</i> {movie.directors.map((p) => p.name).join(' & ')}
            </span>
          )}
          {movie.cast.length > 0 && (
            <span>
              <i>Starring</i> {movie.cast.slice(0, billed).map((p) => p.name).join(' · ')}
            </span>
          )}
        </span>
      )}
    </div>
  )
}
