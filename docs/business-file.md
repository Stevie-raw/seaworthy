# The business file

A business file is a small JSON file that describes how your business makes money. Run `npx github:Stevie-raw/seaworthy new` to get one you can edit, or fill in the form on the [web page](https://stevie-raw.github.io/seaworthy/) and press "Copy the business file".

```json
{
  "name": "Fogwhistle",
  "what": "A calm puzzle game about guiding lost ships home through the fog.",
  "sells": "once",
  "goal": { "total": 8000 },
  "evidence": "signups",
  "numbers": {
    "price": 9.99,
    "storeFee": 30,
    "visitors": [1800, 4000, 9000],
    "conversion": [1, 2.2, 4],
    "cash": 2500,
    "market": 300000
  }
}
```

## Numbers can be ranges

Write one value if you know it. Write `[low, likely, high]` if you don't. Each simulated future draws its own value from that range.

If you give one value for something you can only guess at, the crew gives it a range for you. The less proof you have, the wider it gets, and it always leans towards bad news:

| `evidence` | What it means | A guess could be this much worse | or this much better |
| --- | --- | --- | --- |
| `none` | Just an idea so far | 60% | 40% |
| `talked` | You talked to possible buyers | 45% | 35% |
| `signups` | People signed up or wishlisted it | 30% | 30% |
| `sales` | People have paid | 15% | 15% |

Costs are treated differently. They can turn out 25% higher or 5% lower, whatever your evidence. Numbers you control, like your price, are never widened.

## The numbers

Percentages are written as plain numbers, so 30 means 30%.

| Number | What to put there | Needed? |
| --- | --- | --- |
| `price` | What one sale costs the buyer, or what a customer pays each month | Yes |
| `costPerSale` | What one sale costs you to make and deliver, or what one customer costs you each month | No |
| `storeFee` | The percentage an app store, marketplace or card company takes | No |
| `visitors` | How many people find you each month without ads. For a game or app, count visits to its store page | Yes |
| `growth` | How much those visitors grow each month, in percent. Use a minus if they fade after launch | No |
| `conversion` | Out of 100 visitors, how many buy | Yes |
| `churn` | Out of 100 customers, how many cancel each month | Subscriptions |
| `repeat` | Out of 100 past buyers, how many buy again each month | No, one-off sales only |
| `adSpend` | What you spend on ads each month | No |
| `costPerClick` | What one visitor from ads costs you | With ads |
| `monthlyBills` | What you pay every month, even if you sell nothing | No |
| `cash` | The money you start with | Yes |
| `market` | How many people could ever want this | Yes |
| `capacity` | The most you can sell in a month, or the most subscribers you can look after at once | No |

## Everything else

| Setting | What to put there |
| --- | --- |
| `name` | The name of the business. It gets painted on the hull |
| `what` | One sentence about what you sell |
| `sells` | `"once"` for one-off sales, `"monthly"` for subscriptions |
| `goal` | `{ "perMonth": 500 }` for a monthly profit, or `{ "total": 20000 }` for a total profit |
| `months` | How far ahead to look, from 6 to 60. The default is 24 |
| `currency` | The symbol to show. The default is `$` |
| `rivals` | What people buy today instead, like `[{ "name": "the old app", "price": 15 }]` |
| `dependsOn` | Things you could not replace, like `["Steam"]` |
| `edge` | What is hard to copy about it |
