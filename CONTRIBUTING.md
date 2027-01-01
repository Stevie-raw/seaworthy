# Come aboard

Ideas, bug reports and pull requests are welcome. There is nothing to install: clone the repo and you have everything.

```
npm test        run every test
npm start       open the web page on http://localhost:8080
node bin/seaworthy.js inspect examples/indie-game.json
```

## Good first changes

**Add a fix.** Add an entry to the list in `src/fixes.js`. Say who suggests it, what to actually do, and how it changes the numbers. Then give at least one other crew member an objection in their `argue` block. A test fails if nobody objects, because nothing is free.

**Add an attack.** Add it to `attacksOn` in `src/crew/pirate.js`.

**Teach someone a new flaw.** Each file in `src/crew` is one agent with one question. Add a check to their `inspect`, and a test in `tests/crew.test.js` with a business that has that flaw.

**Improve a judgement call.** If you have real data on what a price rise or a clearer page does, open an issue and share the source. That would make everyone's odds better.

**Plug in another AI.** Any object with a `model` name and an `ask({ system, prompt, schema })` method that returns JSON will work as a brain. See `src/brain.js`.

## House style

- Plain words. Someone with no business training should understand every line of a report.
- No dependencies. That is why it runs in a browser, a terminal and a GitHub Action without a build step.
- Write the test first, and make sure it fails before you fix it.
