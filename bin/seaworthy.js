#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { inspect, hireClaude } from '../src/index.js'
import { terminalReport } from '../src/report/terminal.js'
import { markdownReport } from '../src/report/markdown.js'
import { odds } from '../src/words.js'
import { STARTER } from '../src/starter.js'

const HELP = `
Seaworthy: a crew of agents that tries to sink your business model
before the market does.

  seaworthy new [file]       write a business file to fill in (business.json)
  seaworthy inspect <file>   send the crew aboard

Options for inspect:
  --markdown         print the report as Markdown
  --json             print the report as JSON
  --min-odds <n>     exit with code 1 if the odds today are under n percent
  --voyages <n>      how many futures to simulate (10000)
  --seed <n>         simulate different weather (1)
  --ai               also ask Claude for a second look (needs ANTHROPIC_API_KEY)
  --model <name>     the Claude model to use with --ai (claude-sonnet-5-6)
`

class UsageError extends Error {}

async function main() {
  const { values, positionals } = readArgs()
  const [command, file] = /\.json$/.test(positionals[0] ?? '') ? ['inspect', positionals[0]] : positionals
  if (values.help || !command || command === 'help') return console.log(HELP)
  if (command === 'new') return writeStarter(file ?? 'business.json')
  if (command !== 'inspect') throw new UsageError(`There is no "${command}" command. Run seaworthy on its own to see what it can do.`)
  if (!file) throw new UsageError('Which file? Try: seaworthy inspect business.json')

  const brain = values.ai ? hireClaude({ apiKey: process.env.ANTHROPIC_API_KEY, model: values.model }) : null
  const report = await inspect(readBusiness(file), {
    voyages: wholeNumber(values.voyages, '--voyages', 100, 1_000_000),
    seed: wholeNumber(values.seed, '--seed', 0, 2 ** 31 - 1),
    brain,
  })

  if (values.json) console.log(JSON.stringify(report, null, 2))
  else if (values.markdown) console.log(markdownReport(report))
  else console.log(terminalReport(report, { colour: process.stdout.isTTY && !process.env.NO_COLOR }))

  const least = wholeNumber(values['min-odds'], '--min-odds', 0, 100)
  if (report.odds.before * 100 < least) {
    console.error(`The odds today are ${odds(report.odds.before)}, and you asked for at least ${least}%.`)
    process.exitCode = 1
  }
}

function readArgs() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        markdown: { type: 'boolean' },
        'min-odds': { type: 'string', default: '0' },
        voyages: { type: 'string', default: '10000' },
        seed: { type: 'string', default: '1' },
        ai: { type: 'boolean' },
        model: { type: 'string', default: 'claude-sonnet-5-6' },
        help: { type: 'boolean', short: 'h' },
      },
    })
  } catch (error) {
    throw new UsageError(error.message)
  }
}

function wholeNumber(text, name, low, high) {
  const n = Number(text)
  if (!Number.isInteger(n) || n < low || n > high) throw new UsageError(`${name} needs a whole number from ${low} to ${high}, not "${text}".`)
  return n
}

function readBusiness(file) {
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    throw new UsageError(`Cannot find ${file}. Run "seaworthy new" to make a business file.`)
  }
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new UsageError(`${file} is not valid JSON. ${error.message}`)
  }
}

function writeStarter(file) {
  try {
    writeFileSync(file, `${JSON.stringify(STARTER, null, 2)}\n`, { flag: 'wx' })
  } catch (error) {
    throw new UsageError(error.code === 'EEXIST' ? `${file} already exists, so I left it alone.` : `Could not write ${file}.`)
  }
  console.log(`Wrote ${file}. Fill in your own numbers, then run: seaworthy inspect ${file}`)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 2
})
