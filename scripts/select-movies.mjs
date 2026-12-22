// Which films go into the catalogue. A plain "most voted" list is almost all
// recent blockbusters, so older decades and well-rated lesser-known films get
// their own places.

export const LIMITS = { popular: 2000, perDecade: 60, gems: 400, gemRating: 7.4, gemVotes: 10_000 }

// A high rating from few voters counts for less: each film is pulled towards an
// average score until it has votes enough to stand on its own.
export const weighted = ({ rating, votes }) => (votes * rating + 25_000 * 6.5) / (votes + 25_000)

export function selectMovies(candidates, limits = LIMITS) {
  const byVotes = [...candidates].sort((a, b) => b.votes - a.votes)
  const chosen = new Set(byVotes.slice(0, limits.popular))

  const perDecade = new Map()
  for (const movie of byVotes) {
    const decade = Math.floor(movie.year / 10) * 10
    const count = perDecade.get(decade) ?? 0
    if (count < limits.perDecade) {
      chosen.add(movie)
      perDecade.set(decade, count + 1)
    }
  }

  candidates
    .filter((m) => !chosen.has(m) && m.rating >= limits.gemRating && m.votes >= limits.gemVotes)
    .sort((a, b) => weighted(b) - weighted(a))
    .slice(0, limits.gems)
    .forEach((m) => chosen.add(m))

  return [...chosen].sort((a, b) => b.votes - a.votes)
}
