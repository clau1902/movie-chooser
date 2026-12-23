# CineMatch

Choosing a film shouldn't take longer than watching one. CineMatch shows **one film at a time** and asks for a decision, instead of a list to scroll through. It runs entirely in the browser: no backend, no database, no API keys.

## How it works

1. Tap a **mood** (or **Surprise me**). Each mood answers the questions for you. They skip films from before 1940, "Scare me" skips comedies and "A good cry" skips thrillers; **Fine-tune** lifts those limits.
2. You get one film, with a one-line reason it was picked. Press **Watch this** or **Not this**.
3. After three "Not this" it stops and asks for a different mood, rather than keeping you scrolling.
4. **Watch this** closes the loop: "Tonight's film. Enjoy the film." It stays that way for the rest of the day.

Also there: **Seen it** (never suggested again), **Save for later** (a watchlist in your browser, with export and import, and **Pick one for me** from it), **← Previous**, and a **Fine-tune it yourself** panel (genre, decade, length, rating, well known or hidden gem, actor or director) for when you want something specific. Filters can be shared as a link.

## Getting started

```bash
npm install
npm run catalogue   # once, to build public/movies.json
npm run dev         # http://localhost:5173
```

`npm run catalogue` downloads about 1.4 GB from [IMDb's public datasets](https://developer.imdb.com/non-commercial-datasets/) into a temporary folder and takes a few minutes. It produces a file of roughly 600 KB. To keep the downloads and reuse them, pass a folder: `npm run catalogue -- ~/imdb-data`. Downloaded files are not refreshed; delete them (or use a new folder) to get newer data.

## The catalogue

About 2,600 films, chosen by `scripts/select-movies.mjs` from those with at least 5,000 votes:

- the 2,000 most voted
- the most voted of every decade, so older films are represented
- some highly rated, lesser-known ones (at least 10,000 votes)

It contains movies only: no series, no posters and no plot summaries (each film links to its IMDb page). Actor search covers the four top-billed performers of each film.

IMDb's datasets are licensed for **personal, non-commercial use** and may not be republished. That is why `public/movies.json` is ignored by git: each copy of the project builds its own. Check their terms before hosting the app publicly.

## Development

```bash
npm test
npm run lint
npm run build
```

To serve the built app with nginx, after `npm run catalogue`:

```bash
docker build -f Dockerfile.frontend -t cinematch .
docker run -p 8080:80 cinematch
```
