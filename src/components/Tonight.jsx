import { facts, why } from '../lib/describe.js'
import { MOODS } from '../lib/moods.js'
import { ImdbLink } from './Details.jsx'
import OneSheet from './OneSheet.jsx'

// Where it starts: one question, with a one-tap answer for every mood.
export function Start({ note, tuning, onTune, summary, onMood, onSurprise, children }) {
  return (
    <section className="start">
      <h1>What are you in the mood for?</h1>
      {note && <p className="note" role="status">{note}</p>}
      <div className="mood-grid">
        {MOODS.map((m) => (
          <button type="button" key={m.label} className="mood" onClick={() => onMood(m)}>{m.label}</button>
        ))}
      </div>
      <button type="button" className="suggest wide" onClick={onSurprise}>Surprise me</button>
      <div className="tune">
        <button type="button" className="link" aria-expanded={tuning} onClick={onTune}>
          {tuning ? 'Hide fine-tuning ▴' : 'Fine-tune it yourself ▾'}
        </button>
        {summary && !tuning && <small> {summary}</small>}
        {tuning && <div className="tune-panel">{children}</div>}
      </div>
    </section>
  )
}

// One film at a time, and two buttons.
export function Film({ movie, saved, seen, canGoBack, onWatch, onNot, onSeen, onSave, onBack, onChangeMood }) {
  return (
    <section className="film" key={movie.id} aria-live="polite">
      <div className="film-sheet"><OneSheet movie={movie} /></div>
      <p className="why">{why(movie)}</p>
      <p className="facts">{facts(movie)}</p>
      <div className="decide">
        <button type="button" className="suggest" onClick={onWatch}>Watch this</button>
        <button type="button" className="button big" onClick={onNot}>Not this</button>
      </div>
      <div className="minor">
        <button type="button" className="link" onClick={onSave}>{saved ? '♥ Saved' : '♡ Save for later'}</button>
        <button type="button" className="link" onClick={onSeen}>{seen ? '✓ Seen (undo)' : 'Seen it'}</button>
        {canGoBack && <button type="button" className="link" onClick={onBack}>← Previous</button>}
        <button type="button" className="link" onClick={onChangeMood}>Change mood</button>
      </div>
    </section>
  )
}

// The end of the search.
export function Decided({ movie, onStartOver }) {
  return (
    <section className="film decided">
      <p className="eyebrow">Tonight's film</p>
      <div className="film-sheet"><OneSheet movie={movie} /></div>
      <h2 className="enjoy">Enjoy the film.</h2>
      <p className="why">{why(movie)}</p>
      <p className="facts">{facts(movie)}</p>
      <ImdbLink id={movie.id} />
      <button type="button" className="link" onClick={onStartOver}>Choose a different film</button>
    </section>
  )
}
