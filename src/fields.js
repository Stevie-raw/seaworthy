// Every number a business file can hold, described once.
// The file checks, the simulator and the web form all read this table.
//
//   ask     the question to put to a person (one wording per kind of business, if they differ)
//   unit    money, percent, people or sales
//   needed  always, monthly (subscriptions only), ads (only with an ad budget), or left out
//   only    the kind of business the number applies to
//   doubt   demand or cost if a single number should be widened; left out if you control it
//   better  which direction is good news
export const FIELDS = {
  price: {
    label: 'Price',
    ask: { once: 'What does one sale cost the buyer?', monthly: 'What does a customer pay each month?' },
    unit: 'money', needed: 'always', min: 0.01, better: 'high',
  },
  costPerSale: {
    label: 'Cost per sale',
    ask: { once: 'What does one sale cost you to make and deliver?', monthly: 'What does one customer cost you each month?' },
    unit: 'money', start: 0, min: 0, doubt: 'cost', better: 'low',
  },
  storeFee: {
    label: 'Store or card fee',
    ask: 'What cut does the app store, marketplace or card company take?',
    unit: 'percent', start: 0, min: 0, max: 100, better: 'low',
  },
  visitors: {
    label: 'Free visitors a month',
    ask: 'How many people find you each month without ads?',
    unit: 'people', needed: 'always', min: 0, doubt: 'demand', better: 'high',
  },
  growth: {
    label: 'Visitor growth a month',
    ask: 'How much do those visitors grow each month? Use a minus if they fade after launch.',
    unit: 'percent', start: 0, min: -90, max: 100, doubt: 'demand', better: 'high',
  },
  conversion: {
    label: 'Visitors who buy',
    ask: 'Out of 100 visitors, how many buy?',
    unit: 'percent', needed: 'always', min: 0, max: 100, doubt: 'demand', better: 'high',
  },
  churn: {
    label: 'Customers who cancel',
    ask: 'Out of 100 customers, how many cancel each month?',
    unit: 'percent', needed: 'monthly', only: 'monthly', start: 0, min: 0, max: 100, doubt: 'demand', better: 'low',
  },
  repeat: {
    label: 'Buyers who come back',
    ask: 'Out of 100 past buyers, how many buy again each month?',
    unit: 'percent', only: 'once', start: 0, min: 0, max: 100, doubt: 'demand', better: 'high',
  },
  adSpend: {
    label: 'Ad budget a month',
    ask: 'How much do you spend on ads each month?',
    unit: 'money', start: 0, min: 0, better: 'low',
  },
  costPerClick: {
    label: 'Cost per visitor from ads',
    ask: 'What does one visitor from ads cost you?',
    unit: 'money', needed: 'ads', start: 1, min: 0.001, doubt: 'demand', better: 'low',
  },
  monthlyBills: {
    label: 'Bills a month',
    ask: 'What do you pay every month, even if you sell nothing?',
    unit: 'money', start: 0, min: 0, doubt: 'cost', better: 'low',
  },
  cash: {
    label: 'Starting money',
    ask: 'How much money do you start with?',
    unit: 'money', needed: 'always', min: 0, better: 'high',
  },
  market: {
    label: 'People who could ever buy',
    ask: 'How many people in total could ever want this?',
    unit: 'people', needed: 'always', min: 1, doubt: 'demand', better: 'high',
  },
  capacity: {
    label: 'The most you can handle',
    ask: { once: 'What is the most you can sell in a month?', monthly: 'What is the most customers you can look after at once?' },
    unit: 'sales', start: Infinity, min: 1, better: 'high',
  },
}

export const NAMES = Object.keys(FIELDS)

// How much proof there is that people want this. Decides how far guesses are widened.
export const EVIDENCE = {
  none: 'Just an idea so far',
  talked: 'I have talked to possible buyers',
  signups: 'People have signed up or wishlisted it',
  sales: 'People have paid for it',
}
