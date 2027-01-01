import { VERDICTS } from '../rules.js'

// Listens to everyone, then decides.
export const captain = {
  name: 'Captain',
  asks: 'So what do we do?',

  decide({ after, moves }) {
    const { word, says, alone } = VERDICTS.find(verdict => after >= verdict.from)
    return { word, says: moves.length ? says : alone }
  },
}
