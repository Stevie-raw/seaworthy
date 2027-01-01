# Seaworthy

**A crew of agents that tries to sink your business model before the market does.**

You describe how your business makes money. The crew looks for the flaws, argues over each other's fixes, and tries out dozens of plans in thousands of simulated futures. You get the plan with the best odds, and the one thing to test first.

### [Try it in your browser](https://stevie-raw.github.io/seaworthy/)

There is nothing to install and no account to make. Your numbers never leave the page.

![Four phone screens: the start page with a ship, the crew reporting flaws, the odds rising to 54%, and the plan](docs/screens.webp)

Your business is the ship. The number at the waterline is your odds, so a bad plan sits low in the water.

## What you get

- **Your odds** of reaching your own goal, today and with the plan.
- **What is wrong with it**, sorted into holes that sink you, leaks that cost you, and creaks to keep an eye on.
- **A plan** of three moves at most, each with its catch. Ideas that don't help are thrown out.
- **What to test first**, with a number to beat. For example: "Show the real offer, at the real price, to 3,188 people. If 56 or more buy, carry on."
- **How it holds up** when a rival undercuts you, someone copies you, or you are out for two months.

## Use it in a terminal

You need [Node.js](https://nodejs.org) 20 or newer, and git.

```
npx github:Stevie-raw/seaworthy new
npx github:Stevie-raw/seaworthy inspect business.json
```

The first command writes a business file for you to fill in. [Every number is explained here](docs/business-file.md). Add `--json` or `--markdown` to get the report in another format.

## Use it as a GitHub Action

Keep a `business.json` in your repo, and the crew inspects it every time the numbers change. The report shows up on the run's summary page.

```yaml
name: Inspect the business
on:
  push:
    paths: [business.json]

jobs:
  inspect:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: Stevie-raw/seaworthy@main
        with:
          file: business.json
          min-odds: 40 # optional: fail the run if today's odds are under 40%
```

## Meet the crew

| | Agent | Their one question |
| --- | --- | --- |
| <img src="web/flags/lookout.svg" width="32" alt=""> | **Lookout** | Will enough people buy it? |
| <img src="web/flags/quartermaster.svg" width="32" alt=""> | **Quartermaster** | Does each sale make money? |
| <img src="web/flags/purser.svg" width="32" alt=""> | **Purser** | Will the money last? |
| <img src="web/flags/bosun.svg" width="32" alt=""> | **Bosun** | Does it hold together day to day? |
| <img src="web/flags/pirate.svg" width="32" alt=""> | **Pirate** | How would someone sink it? |
| <img src="web/flags/navigator.svg" width="32" alt=""> | **Navigator** | Which plan has the best odds? |
| <img src="web/flags/captain.svg" width="32" alt=""> | **Captain** | So what do we do? |

They fly real signal flags, each for the first letter of their name. The Pirate flies his own.

Nobody gets a free lunch. If the Quartermaster wants a higher price, the Lookout adds the buyers who will walk away. Only then does the plan go into the simulator. [Read how it works](docs/how-it-works.md).

## Give them a brain

The built-in crew is made of rules and statistics, so it runs offline, costs nothing and gives the same answer every time. It can't tell you that nobody has the problem you are solving.

If you have a Claude API key, each agent can also ask Claude for a second look:

```
export ANTHROPIC_API_KEY=...
npx github:Stevie-raw/seaworthy inspect business.json --ai
```

The AI gets a voice and no vote. Its fixes go through the same arguments and the same simulator as everyone else's, and they get thrown out if they don't help. In the GitHub Action, pass the key as `anthropic-api-key`.

This part is new, and so far it has only been tested against a stand-in for the API. If it trips over something, please [open an issue](https://github.com/Stevie-raw/seaworthy/issues).

## What it can't do

- **It believes your numbers.** If you type in a dream, you get the odds of a dream. Use ranges, and be honest about your evidence.
- **Some sizes are judgement calls.** How much a clearer page helps is not something anyone can look up for your business. Every report shows what was assumed, and [you can change all of it](docs/how-it-works.md#judgement-calls).
- **It is a simple model.** It knows nothing about seasons, taxes, loans or teams.
- **It is not financial advice.** It is a way to find out what to test before you spend money.

## Help build it

New fixes, new attacks and better numbers are all welcome. [Start here](CONTRIBUTING.md).

I'm Stefan Rawlins, and I also make games, which is why the first example is one. Seaworthy is free to use, change and share under the [MIT licence](LICENSE).
