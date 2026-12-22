// Builds public/movies.json from IMDb's public datasets.
//
//   npm run catalogue                 downloads into a new temporary folder
//   npm run catalogue -- <folder>     reuses (or fills) that folder
//
// The datasets are licensed for personal, non-commercial use:
// https://developer.imdb.com/non-commercial-datasets/

import { createReadStream, createWriteStream, existsSync } from 'node:fs'
import { mkdir, mkdtemp, rename, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { createGunzip } from 'node:zlib'
import { selectMovies } from './select-movies.mjs'

const BASE_URL = 'https://datasets.imdbws.com'
const DATASETS = ['title.ratings', 'title.basics', 'title.crew', 'title.principals', 'name.basics']
const OUTPUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'movies.json')
const MIN_VOTES = 5000
const CAST_SIZE = 4

async function download(name, folder) {
  const file = join(folder, `${name}.tsv.gz`)
  if (existsSync(file)) {
    console.log(`  have ${name}`)
    return file
  }
  console.log(`  downloading ${name}`)
  const response = await fetch(`${BASE_URL}/${name}.tsv.gz`)
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`)
  // Written under a temporary name so an interrupted download is not reused.
  await pipeline(Readable.fromWeb(response.body), createWriteStream(`${file}.part`))
  await rename(`${file}.part`, file)
  return file
}

async function eachRow(file, handle) {
  const input = createReadStream(file).pipe(createGunzip())
  const lines = createInterface({ input, crlfDelay: Infinity })
  let header = true
  for await (const line of lines) {
    if (header) {
      header = false
      continue
    }
    handle(line.split('\t'))
  }
}

const value = (field) => (field === '\\N' || field === '' ? null : field)

async function main() {
  const folder = process.argv[2]
    ? resolve(process.argv[2])
    : await mkdtemp(join(tmpdir(), 'imdb-'))
  await mkdir(folder, { recursive: true })
  console.log(`Datasets folder: ${folder}`)

  const files = {}
  for (const name of DATASETS) files[name] = await download(name, folder)

  console.log('Reading ratings')
  const ratings = new Map()
  await eachRow(files['title.ratings'], ([id, rating, votes]) => {
    if (Number(votes) >= MIN_VOTES) ratings.set(id, [Number(rating), Number(votes)])
  })

  console.log('Reading titles')
  const candidates = []
  await eachRow(files['title.basics'], (row) => {
    const [id, type, title, , adult, year, , runtime, genres] = row
    const score = ratings.get(id)
    if (!score || type !== 'movie' || adult === '1') return
    if (!value(year) || !value(runtime) || !value(genres)) return
    candidates.push({
      id,
      title,
      year: Number(year),
      runtime: Number(runtime),
      genres: genres.split(','),
      rating: score[0],
      votes: score[1],
    })
  })

  const movies = selectMovies(candidates)
  const byId = new Map(movies.map((m) => [m.id, m]))
  console.log(`Chose ${movies.length} of ${candidates.length} films`)

  console.log('Reading directors')
  const directors = new Map()
  await eachRow(files['title.crew'], ([id, list]) => {
    if (byId.has(id) && value(list)) directors.set(id, list.split(',').slice(0, 3))
  })

  console.log('Reading cast (the largest file)')
  const cast = new Map()
  await eachRow(files['title.principals'], ([id, ordering, person, category]) => {
    if (!byId.has(id) || (category !== 'actor' && category !== 'actress')) return
    if (!cast.has(id)) cast.set(id, [])
    cast.get(id).push([Number(ordering), person])
  })
  for (const [id, people] of cast) {
    const billed = people.sort((a, b) => a[0] - b[0]).map((p) => p[1])
    cast.set(id, [...new Set(billed)].slice(0, CAST_SIZE))
  }

  console.log('Reading names')
  const wanted = new Set([...directors.values(), ...cast.values()].flat())
  const names = new Map()
  await eachRow(files['name.basics'], ([id, name]) => {
    if (wanted.has(id)) names.set(id, name)
  })

  // People are kept by IMDb id: two different people can share a name.
  const known = (ids = []) => ids.filter((id) => names.has(id))
  const people = {}
  for (const movie of movies) {
    movie.directors = known(directors.get(movie.id))
    movie.cast = known(cast.get(movie.id))
    for (const id of [...movie.directors, ...movie.cast]) people[id] = names.get(id)
  }

  await mkdir(dirname(OUTPUT), { recursive: true })
  await writeFile(OUTPUT, JSON.stringify({ builtOn: new Date().toISOString().slice(0, 10), people, movies }))
  const { size } = await stat(OUTPUT)
  console.log(`Wrote ${OUTPUT} (${movies.length} films, ${Math.round(size / 1024)} KB)`)
}

await main()
