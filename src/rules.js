// House rules. Every judgement call in Seaworthy lives in this file.
//
// None of these numbers come from a study. They are honest starting points,
// so if you know your market better, change them and run the crew again.

// If you give one number instead of a range, how far off could it be?
// The less proof you have, the wider the guess. It always leans towards bad news.
export const DOUBT = {
  none: { worse: 0.6, better: 0.4 },
  talked: { worse: 0.45, better: 0.35 },
  signups: { worse: 0.3, better: 0.3 },
  sales: { worse: 0.15, better: 0.15 },
}

// Costs are easier to know than demand, but they still tend to grow.
export const COST_DOUBT = { worse: 0.25, better: 0.05 }

// How much a normal month swings up or down by pure luck.
export const WEATHER = 0.25

// When does something count as a flaw?
export const LIMITS = {
  thinShare: 0.4, // keeping less than this much of the price is thin
  healthyReturn: 3, // a customer should be worth this many times what they cost to win
  slowPayback: 12, // months to earn back the cost of winning a customer
  shortStay: 6, // months an average customer stays
  shortRunway: 6, // months you could last with no sales at all
  sinkWarning: 0.15, // share of voyages that run out of money
  sinkAlarm: 0.5,
  bigSlice: 0.1, // share of the whole market you would need
  hugeSlice: 0.5,
  stretch: 1.3, // sales you need, compared with the sales you expect
  fantasy: 3,
  pricey: 1.5, // your price compared with the cheapest rival
  cheap: 0.6, // your price compared with the average rival
  fading: -0.03, // monthly change in visitors
}

// A customer's worth is counted over this many months at most.
export const LONGEST_STAY = 36

// Odds come first. Once a plan is this likely to work, more profit is what makes it better.
export const SAFE = 0.95

// What each extra move has to add to earn its place in the plan: 2 points of odds,
// or about 15% more profit once the plan is safe.
export const WORTH_IT = 0.02

// A plan that leaves a hole open loses this much of its score, per hole.
export const OPEN_HOLE = 0.03

// The longest a first test may take, in months. After that, nobody finishes it.
export const LONGEST_TEST = 3

// The most moves the Captain will put in one plan. More than three rarely get done.
export const MOST_MOVES = 3

// What the Captain says, by the odds of reaching the goal. `alone` is for when no plan helped.
export const VERDICTS = [
  {
    from: 0.7, word: 'Sail',
    says: 'With this plan the numbers hold up. Run the first test, then go.',
    alone: 'This is already as good as anything we tried. Run the first test, then go.',
  },
  {
    from: 0.4, word: 'Test, then sail',
    says: 'With this plan it can work, but it is close to a coin flip. Let the first test decide.',
    alone: 'This is close to a coin flip, and nothing we tried improves it. Let the first test decide.',
  },
  {
    from: 0.15, word: 'Stay in port',
    says: 'Even with the best plan we found, the odds are against you. Run the first test before you spend anything.',
    alone: 'The odds are against you, and nothing we tried improves them. Run the first test before you spend anything.',
  },
  {
    from: 0, word: 'Do not sail',
    says: 'The best plan we found is still a long shot. Change the idea, the price or the goal, then bring it back.',
    alone: 'Nothing we tried gets this business to your goal. Change the idea, the price or the goal, then bring it back.',
  },
]
