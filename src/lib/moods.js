import { DEFAULT_FILTERS, OLDER } from './filters.js'

// Silent and very early films are a harder watch than a one-tap pick should spring on anyone.
export const EASY = { ...DEFAULT_FILTERS, since: 1940 }

// One tap answers all the questions at once.
const mood = (label, answers) => ({ label, filters: { ...EASY, ...answers } })

export const MOODS = [
  mood('Short and funny', { genres: ['Comedy'], runtime: 'short' }),
  mood('Edge of your seat', { genres: ['Thriller'], rating: 7 }),
  mood('Scare me', { genres: ['Horror'], without: ['Comedy'] }),
  mood('A good cry', { genres: ['Drama', 'Romance'], rating: 7, without: ['Thriller'] }),
  mood('Family night', { genres: ['Family'] }),
  mood('A classic I missed', { decade: OLDER, rating: 7.5 }),
  mood('Hidden gem', { fame: 'gems' }),
]
