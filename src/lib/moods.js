import { DEFAULT_FILTERS, OLDER } from './filters.js'

// One tap answers all the questions at once.
const mood = (label, answers) => ({ label, filters: { ...DEFAULT_FILTERS, ...answers } })

export const MOODS = [
  mood('Short and funny', { genres: ['Comedy'], runtime: 'short' }),
  mood('Edge of your seat', { genres: ['Thriller'], rating: 7 }),
  mood('Scare me', { genres: ['Horror'] }),
  mood('A good cry', { genres: ['Drama', 'Romance'], rating: 7 }),
  mood('Family night', { genres: ['Family'] }),
  mood('A classic I missed', { decade: OLDER, rating: 7.5 }),
  mood('Hidden gem', { fame: 'gems' }),
]
