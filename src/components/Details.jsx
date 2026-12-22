import { useEffect, useRef } from 'react'
import { duration } from '../lib/describe.js'
import OneSheet from './OneSheet.jsx'

export function Facts({ movie }) {
  const facts = [movie.year, movie.runtime && duration(movie.runtime), movie.genres.join(', ')].filter(Boolean)
  return (
    <p className="facts">
      {movie.rating !== null && <strong>★ {movie.rating.toFixed(1)}</strong>}
      {facts.map((f) => <span key={f}>{f}</span>)}
    </p>
  )
}

export function ImdbLink({ id }) {
  return (
    <a className="button" href={`https://www.imdb.com/title/${id}/`} target="_blank" rel="noreferrer">
      Plot and trailer on IMDb ↗
    </a>
  )
}

export default function Details({ movie, saved, seen, onSave, onSeen, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
  }, [])

  const people = (label, list) =>
    list.length > 0 && (
      <div className="credits">
        <h3>{label}</h3>
        {list.map((p) => <span key={p.id}>{p.name}</span>)}
      </div>
    )

  return (
    <dialog ref={ref} className="details" onClose={onClose} aria-label={movie.title}
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="details-body">
        <OneSheet movie={movie} small />
        <div>
          <button type="button" className="close" onClick={onClose} aria-label="Close">✕</button>
          <h2>{movie.title}</h2>
          <Facts movie={movie} />
          {people('Direction', movie.directors)}
          {people('Cast', movie.cast)}
          <div className="actions">
            <button type="button" className="button primary" onClick={onSave}>
              {saved ? '♥ Saved' : '♡ Save for later'}
            </button>
            <button type="button" className="button" onClick={onSeen}>
              {seen ? '✓ Seen (undo)' : 'Mark as seen'}
            </button>
            <ImdbLink id={movie.id} />
          </div>
        </div>
      </div>
    </dialog>
  )
}
