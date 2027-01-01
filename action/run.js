// The GitHub Action. Reads a business file, puts the report in the job summary,
// and can fail the run when the odds are too low.

import { appendFileSync, readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { inspect, hireClaude } from '../src/index.js'
import { terminalReport } from '../src/report/terminal.js'
import { markdownReport } from '../src/report/markdown.js'
import { odds } from '../src/words.js'

const input = name => (process.env[`INPUT_${name.toUpperCase()}`] ?? '').trim()
const escape = text => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
const fail = (message, file) => {
  const where = file ? ` file=${escape(file).replace(/:/g, '%3A').replace(/,/g, '%2C')}` : ''
  console.log(`::error${where}::${escape(message)}`)
  process.exitCode = 1
}

async function main() {
  const file = input('file') || 'business.json'
  const least = Number(input('min-odds') || 0)
  const voyages = Number(input('voyages') || 10000)
  const key = input('anthropic-api-key')
  const model = input('model') || undefined

  let report
  try {
    const business = JSON.parse(readFileSync(file, 'utf8'))
    report = await inspect(business, { voyages, brain: key ? hireClaude({ apiKey: key, model }) : null })
  } catch (error) {
    return fail(error.code === 'ENOENT' ? `Cannot find ${file}.` : error.message, file)
  }

  // Text from the business file goes to the log, so make sure none of it can act as a command.
  const pause = randomUUID()
  console.log(`::stop-commands::${pause}`)
  console.log(terminalReport(report, { colour: true }))
  console.log(`::${pause}::`)

  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdownReport(report))
  if (process.env.GITHUB_OUTPUT) {
    const percent = share => (share * 100).toFixed(1)
    appendFileSync(process.env.GITHUB_OUTPUT, `odds=${percent(report.odds.before)}\nodds-with-plan=${percent(report.odds.after)}\nverdict=${report.verdict.word}\n`)
  }
  if (report.odds.before * 100 < least) fail(`The odds today are ${odds(report.odds.before)}, and this workflow asks for at least ${least}%.`, file)
}

main()
