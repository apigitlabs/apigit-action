// Runs the apigit CLI for the GitHub Action (action.yml): splits the `run` input like a command line, without a
// shell, and exits with the CLI's own exit code.
const { spawnSync } = require('node:child_process');

function splitArgs(input) {
  const args = [];
  let cur = '';
  let quote = null;
  let started = false;
  for (const ch of input) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      started = true;
    } else if (/\s/.test(ch)) {
      if (cur || started) args.push(cur);
      cur = '';
      started = false;
    } else {
      cur += ch;
    }
  }
  if (quote) throw new Error(`unmatched ${quote} in the "run" input`);
  if (cur || started) args.push(cur);
  return args;
}

if (require.main === module) {
  let args;
  try {
    args = splitArgs(process.env.APIGIT_CLI_ARGS || '');
  } catch (e) {
    console.error(`apigit action: ${e.message}`);
    process.exit(2);
  }
  const version = process.env.APIGIT_CLI_VERSION || 'latest';
  const r = spawnSync('npx', ['--yes', `@apigit/cli@${version}`, ...args], { stdio: 'inherit', shell: process.platform === 'win32' });
  process.exit(r.status === null ? 1 : r.status);
}

module.exports = { splitArgs };
