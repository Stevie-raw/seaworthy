# How it works

## One voyage

A voyage is one possible future of your business, lived month by month. It starts by drawing every uncertain number from its range. Then, each month:

1. Visitors arrive: your free visitors, grown or shrunk so far, plus what your ad budget buys. A normal month swings about 25% by luck.
2. Some of them buy. The number of buyers is a whole number, drawn at random, because three sales instead of five is a big deal when you are small. The more of your market has already bought, the fewer are left.
3. Subscribers cancel at random, or past buyers come back at random.
4. If more people want it than you can handle, the rest are turned away.
5. You earn your price minus the store's cut and the cost of each sale. Then you pay your bills and your ads.

If the cash drops below zero in any month, the voyage sinks. If it stays afloat **and** reaches your goal, it counts as a success. For a monthly goal, that means the average profit over the last three months. For a total goal, it means everything you earned on top of what you started with.

Your odds are the share of 10,000 voyages that succeed.

## Same storms for everyone

Every random roll has an address: a seed, a voyage and a slot. The same address always gives the same roll. So when two plans are compared, voyage 812 has the same good and bad months in both, and the difference between them comes from the plan and not from luck. It also means the same file always gives the same report.

## Four rounds

**1. Look.** Five agents inspect the business, each with one question. They report flaws as holes, leaks or creaks, and put fixes on the table.

**2. Argue.** Every fix comes with good news only. The other agents add the bad news: a higher price loses some buyers, and help costs money in quiet months too. Both halves go into the simulator.

**3. Sail.** The Navigator tries every fix alone, then every pair, then builds the best pairs into plans of three. The finalists sail again in weather nobody has seen, because the winner of a big contest is partly just lucky.

**4. Decide.** The Captain takes the shortest plan that does the job:

- Odds come first. Once a plan is 95% likely to work, more profit is what makes it better.
- Each extra move has to add at least 2 points of odds, or about 15% more profit once the plan is safe.
- A plan that leaves a hole open loses 3 points for it.
- The odds you see come from a third set of weather that no plan was picked in.

Then the Pirate attacks the finished plan.

## What decides it

To find the number that matters most, Seaworthy ranks all 10,000 voyages by each number and by how well they did, and checks how closely the two rankings match. The squared matches, scaled to add up to 100%, are the shares you see.

## The first test

The test is aimed at the number that matters most. Seaworthy finds the line that best separates the voyages that made it from the ones that did not, and turns it into something you can do.

When the number is a share of people, like how many visitors buy, it also works out how many people you need to ask. It uses exact binomial odds to find the smallest test where a bad idea slips through at most 1 time in 10, and a good idea gets stopped at most 1 time in 5. If that would take longer than three months with the traffic you expect, you get a smaller test that can only tell you when to stop.

If nearly every voyage succeeds, there is no such line. Then the test tells you how wrong you could be before the plan breaks.

## Judgement calls

Some numbers here cannot be calculated. How much does a clearer page help? How many buyers leave when the price goes up? I had to pick sensible ranges, and they are not from a study. They live in three places, so you can check them and change them:

- [`src/rules.js`](../src/rules.js): how far guesses are widened, and when something counts as a flaw
- [`src/fixes.js`](../src/fixes.js): how much each fix helps
- The `argue` part of each file in [`src/crew`](../src/crew): what each fix costs you

Every report lists what was assumed for each move.

## Checking the simulator

[`tests/second-opinion.py`](../tests/second-opinion.py) is a second simulator, written separately in Python. It runs the example businesses 200,000 times each, with and without moves, and compares the odds. The two agree to within half a percentage point.
