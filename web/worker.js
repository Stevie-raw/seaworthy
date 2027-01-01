// Runs the crew in the background, so the page never freezes.

import { inspect } from '../src/index.js'

onmessage = async ({ data }) => {
  try {
    const report = await inspect(data, { onLog: line => postMessage({ line }) })
    postMessage({ report })
  } catch (error) {
    postMessage({ problems: error.problems ?? [error.message] })
  }
}
