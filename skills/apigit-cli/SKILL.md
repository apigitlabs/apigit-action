---
name: apigit-cli
description: Use the apigit command line to lint, score and bundle OpenAPI files, and to publish, list or remove API documents and mock servers on APIGit. Use when the user asks to check an OpenAPI or Swagger file, judge how ready a spec is for AI agents, bundle a multi-file spec, publish or unpublish API docs, create, call or delete a mock server, read mock request logs, or set up these checks in CI.
---

# apigit CLI

`apigit` works on OpenAPI files locally and talks to APIGit (https://app.apigit.com), where specs live in git
repositories. If anything here disagrees with `apigit <command> --help`, the help output wins. `apigit context`
prints every command and option as JSON.

Run it with `npx @apigit/cli <command>` or, when installed, `apigit <command>`.

## Rules

- Add `--json` whenever you will read the output. Data comes on stdout, messages and errors on stderr.
- Branch on the exit code: 0 ok; 1 the check failed (findings, low score); 2 bad arguments or could not run;
  3 not logged in or not allowed; 4 not found; 5 conflict; 6 plan limit reached; 7 network or server trouble (retry later).
- An error with code `cli_version` means `apigit.yaml` asks for another CLI version: run the `apigit upgrade` command
  the message names (with `npx`, use `npx @apigit/cli@<version>` instead). `apigit upgrade --check --json` reports the
  installed and the latest version. Do not upgrade on your own for any other reason.
- Before a command that needs a login (`doc`, `mock`, `plan`, `api`), run `apigit auth status --json`. On exit 3,
  tell the user to run `apigit auth login` in their own terminal: it shows a code to approve in the browser. Where
  there is no browser (a script, CI), the user sets `APIGIT_TOKEN`, or creates a "CLI and automation" token in
  APIGit under Settings > Access Tokens and runs `echo "$TOKEN" | apigit auth login --with-token`. Never ask the
  user to paste a token into the chat, and never print one.
- Before a write (`doc publish`, `doc unpublish`, `mock publish`, `mock delete`), run it once with `--dry-run` and
  show the user what would be sent. `unpublish` and `delete` need `--yes` outside a terminal: add it only after the
  user has agreed to that specific removal.
- A publish uses a commit that is already pushed. Commit and push with git first; the CLI does not push.
- Exit 6 means the user's plan does not allow more. Report the message; do not retry.

## Regions

APIGit has two regions, `us` (https://app.apigit.com, the default) and `eu` (https://app.eu.apigit.com, data stored
in Stockholm, Sweden). Accounts and tokens are separate per region, and an account cannot be moved. Every command
takes `--region us|eu`; `APIGIT_REGION` and `region:` in `apigit.yaml` do the same. `--host` wins over `--region`, and
`APIGIT_HOST` over `APIGIT_REGION`; naming both at one level, or an unknown region, is exit 2.
`apigit login --region eu` stores the token for the EU and makes it the default. `apigit auth status` shows the
region. If a command answers "not logged in" and the user's account is in the other region, retry with `--region`
and do not log in again. An MCP entry for the EU is `apigit mcp --region eu`.

## Offline commands (no login, no network)

```bash
apigit lint openapi.yaml --json                 # findings: file, code, message, severity, path, line, column
apigit lint openapi.yaml --builtin owasp-top10  # builtins: oas-best-practice (default), owasp-top10, url-guideline, document
apigit lint openapi.yaml --ruleset .spectral.yaml --fail-severity warn
apigit score openapi.yaml --json                # 0 to 100 agent-readiness, with targets and violations per rule
apigit score openapi.yaml --min 80              # exit 1 below 80
apigit bundle openapi.yaml -o dist/openapi.yaml # one file, external $refs resolved
```

`lint` picks its rule set in this order: `--ruleset`, `--builtin`, `.spectral.yaml` in the working directory, then
`oas-best-practice`. It exits 1 only for findings at or above `--fail-severity` (default `error`).

Fixing findings: take one rule at a time, edit the spec, and lint again. For `score`, the rules with the most
violations and the highest weight raise the score fastest: operationId on every operation, then summaries,
descriptions, an error response per operation, schemas on success responses.

## Platform commands (need a login)

The repository is `-R <owner>/<name>`, else `repo` in `apigit.yaml`, else the `origin` remote of the working directory.

```bash
apigit auth status --json
apigit plan --json                                           # plan limits and mock usage

apigit breaking origin/main HEAD openapi.yaml --json         # exit 1 when a change can break a client (offline)
apigit diff v1.0.0 HEAD openapi.yaml --json                  # every change between two refs, or two files
apigit lint --org <org> --report-status                      # add the organization's rule sets; post the commit status apigit/lint

apigit doc list --json                                       # published versions of the repository
apigit doc view <version> --json                             # one version; .agent has its llms.txt, Skill and MCP addresses
apigit doc publish --version 1.2.0 --commit <sha> --access member    # member | public | viewers
apigit doc publish --version latest --ref main --overwrite   # follow a branch (paid plans)
apigit doc unpublish 1.2.0 --yes

apigit mock list --json
apigit mock publish --name petstore --commit <sha> --type spec --mount openapi.yaml:/v1
apigit mock call petstore /v1/pets                           # sends the mock's access token when it has one
apigit mock logs petstore --size 20 --json
apigit mock delete petstore --yes

apigit mock serve openapi.yaml --port 4010                   # local, offline: a spec-based mock of the file, under the path of its servers URL (--base / for the root)
apigit mock serve apigit-mock --port 4010                    # local, offline: the code-based mock (main.js)
apigit preview --no-open                                    # local: the whole site as the published page shows it, on http://127.0.0.1:4011;
                                                             # reloads on edits, runs until stopped (first run downloads the viewer)
apigit preview docs/intro.md --no-open                      # the same, opened on that file
apigit preview --no-open --no-tryit                         # the same, with Try it turned off on OpenAPI pages
apigit preview --no-open --theme birch                       # the same, in another theme than the saved one: sequoia, clover, fern,
                                                             # cedar, juniper, birch or alder (a known "theme" in apigit.json wins)
apigit preview --no-open --no-site-settings                 # the same, with the default look: by default a logged-in preview of an APIGit
                                                             # repository reads its saved site settings (theme, colours, logo, header, footer)
                                                             # once at start and prints "Site settings: from <owner>/<name>" or
                                                             # "Site settings: none (<reason>); showing the default look" on stderr

apigit api /api/v1/user                                      # any other API route
```

A mock name is a DNS label (lower-case letters, digits, `-`); the mock answers at the `mock_url` that
`mock publish` and `mock view` return.

## In CI

Set `APIGIT_TOKEN` (and `APIGIT_HOST` for a host other than app.apigit.com) as secrets; nothing is stored.
In GitHub Actions a stored secret is not needed: with `permissions: id-token: write`, the job runs
`apigit auth login --github-oidc -R <owner>/<repo>` once a repository admin has run `apigit ci trust add <github-owner>/<name>`.

```bash
npx @apigit/cli lint openapi.yaml --format github-actions    # also: junit, sarif, json
npx @apigit/cli score openapi.yaml --min 70
npx @apigit/cli doc publish --version "$TAG" --commit "$GITHUB_SHA" --access public
```
