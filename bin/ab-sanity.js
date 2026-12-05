#!/usr/bin/env node
// ab-sanity CLI entry point.
import { main } from '../src/node/cli.js';

// Exit quietly when piped into a command that closes early (e.g. `| head`).
process.stdout.on('error', (err) => {
  if (/** @type {NodeJS.ErrnoException} */ (err).code === 'EPIPE') process.exit(0);
  throw err;
});

const code = await main(process.argv.slice(2), {
  stdout: (s) => process.stdout.write(`${s}\n`),
  stderr: (s) => process.stderr.write(`${s}\n`),
  env: process.env,
  isTTY: Boolean(process.stdout.isTTY),
  readStdin: async () => {
    const chunks = [];
    let size = 0;
    for await (const c of process.stdin) {
      size += c.length;
      if (size > 5 * 1024 * 1024) throw new Error('stdin exceeds 5 MB');
      chunks.push(c);
    }
    return Buffer.concat(chunks).toString('utf8');
  },
});
process.exitCode = code;
