import assert from 'node:assert/strict'
import test from 'node:test'
import { selectMovies } from '../scripts/select-movies.mjs'
import { facts, why } from '../src/lib/describe.js'
import { DEFAULT_FILTERS, describeFilters, filterMovies, liftLimits, peopleIn, pickSeveral, searchPeople } from '../src/lib/filters.js'
import { MOODS } from '../src/lib/moods.js'
import { cleanFilters, readUrl, writeUrl } from '../src/lib/url.js'
import { fromEntry, parseImport, toEntry } from '../src/lib/watchlist.js'

const movie = (id, extra = {}) => ({
  id, title: id, year: 1999, runtime: 100, genres: ['Drama'], rating: 7, votes: 100_000,
  directors: [], cast: [], ...extra,
})
const person = (id, name) => ({ id, name })
const ada = person('nm0000001', 'Ada Ray')
const films = [
  movie('tt1', { title: 'Amélie', genres: ['Comedy', 'Romance'], year: 2001, rating: 8.3, votes: 800_000 }),
  movie('tt2', { genres: ['Comedy'], runtime: 85, rating: 5 }),
  movie('tt3', { runtime: 200, rating: 7.8, votes: 20_000, directors: [ada] }),
]
const ids = (filters) => filterMovies(films, { ...DEFAULT_FILTERS, ...filters }).map((m) => m.id)

test('every chosen category has to match', () => {
  assert.deepEqual(ids({ genres: ['Comedy', 'Romance'] }), ['tt1'])
  assert.deepEqual(ids({ rating: 0, genres: ['Comedy'], runtime: 'short' }), ['tt2'])
  assert.deepEqual(ids({ decade: 1990 }), ['tt3'])
  assert.deepEqual(ids({ fame: 'hits' }), ['tt1'])
  assert.deepEqual(ids({ fame: 'gems', runtime: 'long', person: ada.id }), ['tt3'])
})

test('suggestions are different, unseen, and fresh ones come first', () => {
  const none = new Set()
  const ask = (count, seen, offered, showing) =>
    pickSeveral(films, count, { seen, offered, showing }, () => 0).map((m) => m.id)
  assert.deepEqual(ask(3, none, none), ['tt1', 'tt2', 'tt3'])
  assert.deepEqual(ask(3, new Set(['tt1']), none), ['tt2', 'tt3'])
  assert.deepEqual(ask(2, none, new Set(['tt1', 'tt2'])), ['tt3', 'tt1'])
  assert.deepEqual(ask(2, none, none, new Set(['tt1'])), ['tt2', 'tt3'])
  assert.deepEqual(ask(3, none, none, new Set(['tt1'])), ['tt2', 'tt3', 'tt1'])
  assert.deepEqual(ask(3, new Set(['tt1', 'tt2', 'tt3']), none), [])
})

test('each mood is a valid set of answers that survives a link', () => {
  for (const mood of MOODS) {
    assert.deepEqual(cleanFilters(mood.filters), mood.filters)
    const link = writeUrl({ filters: mood.filters, view: 'pick' })
    assert.deepEqual(readUrl(link, null).filters, mood.filters, mood.label)
  }
})

test('"before 1970" covers every older decade', () => {
  const list = [movie('a', { year: 1924 }), movie('b', { year: 1969 }), movie('c', { year: 1970 })]
  assert.deepEqual(filterMovies(list, { ...DEFAULT_FILTERS, decade: 'older' }).map((m) => m.id), ['a', 'b'])
})

test('people search ignores accents and case', () => {
  assert.deepEqual(searchPeople([person('nm3', 'Zoë Ray')], 'zoe'), [person('nm3', 'Zoë Ray')])
  assert.deepEqual(searchPeople([ada, person('nm2', 'Bo Li')], 'ADA'), [ada])
})

test('filters survive a shared link', () => {
  const filters = {
    genres: ['Sci-Fi'], decade: 1980, runtime: 'mid', rating: 0, fame: 'gems', person: ada.id,
    without: ['Comedy'], since: 1940,
  }
  const state = { filters, view: 'watchlist' }
  assert.deepEqual(readUrl(writeUrl(state), null), state)
})

test('links from the old version and junk values are handled', () => {
  const old = readUrl('?view=top-rated&type=movie&genres=Crime&rating=7', null)
  assert.equal(old.view, 'pick') // the browsing screens are gone
  assert.equal(old.filters.rating, 7)
  assert.deepEqual(cleanFilters({ genres: 'x', runtime: 'constructor', rating: 3, decade: 'no' }), DEFAULT_FILTERS)
})

test('watchlist keeps the old field names and rejects other files', () => {
  const [entry] = parseImport(JSON.stringify([toEntry(films[0], 1), { nope: true }]))
  assert.equal(entry.primary_title, 'Amélie')
  assert.deepEqual(fromEntry(entry).genres, ['Comedy', 'Romance'])
  assert.throws(() => parseImport('{"a":1}'))
  assert.throws(() => parseImport('[{"nope":1}]'))
})

test('the catalogue keeps older and well-rated lesser-known films', () => {
  const candidates = [
    movie('new1', { year: 2020, votes: 900 }),
    movie('new2', { year: 2021, votes: 800 }),
    movie('old', { year: 1950, votes: 10 }),
    movie('gem', { year: 2022, votes: 5, rating: 9 }),
    movie('dud', { year: 2022, votes: 4, rating: 3 }),
  ]
  const chosen = selectMovies(candidates, { popular: 2, perDecade: 1, gems: 1, gemRating: 7.4, gemVotes: 0 })
  assert.deepEqual(chosen.map((m) => m.id), ['new1', 'new2', 'old', 'gem'])
})

test('active answers can be read back in words', () => {
  assert.deepEqual(describeFilters(DEFAULT_FILTERS), ['★ 6+'])
  assert.deepEqual(describeFilters({ ...DEFAULT_FILTERS, person: ada.id }, () => 'Ada Ray').at(-1), 'Ada Ray')
  assert.deepEqual(
    describeFilters({ ...DEFAULT_FILTERS, genres: ['Comedy'], decade: 1990, rating: 0, fame: 'gems' }),
    ['Comedy', '1990s', 'Hidden gems'],
  )
})

test('a damaged saved entry cannot break the page', () => {
  const entry = { tconst: 'tt9', primary_title: 'Odd', start_year: { a: 1 }, average_rating: 'x' }
  const read = fromEntry(entry)
  assert.equal(read.year, null)
  assert.equal(read.rating, null)
  assert.equal(read.entry, entry)
})

test('an old link without a rating means any rating', () => {
  assert.equal(readUrl('?view=discover&genres=Horror', null).filters.rating, 0)
  assert.equal(readUrl('?view=browse', { rating: 8 }).filters.rating, 8)
})

test('two people who share a name stay apart', () => {
  const director = person('nm0000010', 'Sam Lee')
  const actor = person('nm0000011', 'Sam Lee')
  const list = [
    movie('d1', { directors: [director], title: 'Directed', votes: 5 }),
    movie('a1', { cast: [actor], title: 'Acted', votes: 9 }),
  ]
  assert.deepEqual(filterMovies(list, { ...DEFAULT_FILTERS, person: director.id }).map((m) => m.id), ['d1'])
  const people = peopleIn(list)
  assert.equal(people.length, 2)
  assert.deepEqual(people.map((p) => p.known).sort(), ['Acted (1999)', 'Directed (1999)'])
})

test('person ids from links are checked, names from older links are ignored', () => {
  assert.equal(readUrl('?genres=Drama&person_id=nm0000093', null).filters.person, 'nm0000093')
  assert.equal(readUrl('?genres=Drama&person_id=x', null).filters.person, '')
  assert.equal(readUrl('?genres=Drama&person_name=Ada+Ray', null).filters.person, '')
})

test('someone who directs and acts in one film is counted once', () => {
  const both = person('nm0000020', 'Orson Test')
  const list = [movie('x', { directors: [both], cast: [both], title: 'X' }), movie('y', { cast: [ada], title: 'Y' })]
  assert.deepEqual(peopleIn(list).map((p) => p.id), [both.id, ada.id]) // one film each: order is by first appearance
  const twice = [...list, movie('z', { cast: [ada], title: 'Z' })]
  assert.equal(peopleIn(twice)[0].id, ada.id) // two films beat one, however the credits are listed
})

test('the line under a film says what kind it is and who rates it', () => {
  assert.equal(why(movie('a', { votes: 450_000, rating: 8.1 })), 'Crowd favourite · Rated 8.1 by 450K people')
  assert.equal(why(movie('b', { votes: 20_000, rating: 7.8 })), 'Hidden gem · Rated 7.8 by 20K people')
  assert.equal(why(movie('c', { votes: 90_000, rating: 7.1, year: 1954 })), 'A classic · Rated 7.1 by 90K people')
  assert.equal(why({ ...fromEntry({ tconst: 'tt1', primary_title: 'Old' }) }), '')
  assert.equal(facts(movie('d', { year: 2001, runtime: 89, genres: ['Comedy', 'Drama'] })), '2001 · 1h 29m · Comedy, Drama')
})

test('moods leave out early films and the genres that spoil them', () => {
  const list = [
    movie('silent', { genres: ['Horror'], year: 1928 }),
    movie('spoof', { genres: ['Comedy', 'Horror'] }),
    movie('scary', { genres: ['Horror'], year: 1940 }),
    movie('weepy', { genres: ['Drama', 'Romance'] }),
    movie('tense', { genres: ['Drama', 'Romance', 'Thriller'] }),
  ]
  const pick = (label) => filterMovies(list, MOODS.find((m) => m.label === label).filters).map((m) => m.id)
  assert.deepEqual(pick('Scare me'), ['scary'])
  assert.deepEqual(pick('A good cry'), ['weepy'])
  assert.ok(MOODS.every((m) => m.filters.since === 1940))
  assert.deepEqual(filterMovies(list, liftLimits(MOODS[2].filters)).map((m) => m.id), ['silent', 'spoof', 'scary'])
})
