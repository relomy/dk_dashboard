# The prod check runs in GitHub Actions on demand and commits only failing snapshots

## Context

[ADR-0005](0005-dashboard-verifies-itself-against-the-producer-contract.md) rejected scheduled prod
monitoring, and the docs said the prod check "never runs in CI". That tied the check to one laptop with a
`wrangler login`, while the verification checklist asks for its report on every Live view or snapshot-handling
change. Prod snapshots also age out of R2 after 30 days, so the evidence for a quirk is gone unless someone
captures it by hand. PR CI checks the Live view only against the producer's goldens and a few prod fixtures
captured early in October 2026.

## Decision

The prod check runs in a manually dispatched GitHub Actions workflow (`prod-check.yml`) with an R2 access key
that can only read the `dk-dashboard-data` bucket (an R2 token with Object Read only, scoped to that bucket), stored
with the account ID as repository secrets.

- **On demand.** The operator dispatches it from the GitHub app or website; nothing triggers it automatically.
- **Read-only.** CI reads through R2's S3-compatible API (`GET` only, signed by `curl --aws-sigv4`), and the wrangler
  source still runs only `whoami` and `object get`. CI does not use wrangler: a bucket-scoped R2 token is refused
  by the REST endpoint wrangler calls (`403`, code 10000), and the only token it accepts reads every R2 bucket in the account.
- **No check logic in the YAML.** The workflow runs `npm run prod:check`, publishes its report to the job
  summary and exits with its exit code.
- **Commits only what caught something.** A passing run commits nothing. A run that fails the Live contract
  leaves a draft PR adding the failing snapshot as a prod fixture (in `contract/prod-fixtures/`, outside the site build); one that fails only on the
  producer's presence warnings is meant to leave an issue for a producer fix.

We rejected:

- **A required check on every PR.** Its verdict depends on what is live that day, so it would be red or green
  for reasons unrelated to the change.
- **A scheduled capture.** It grows the corpus with fixtures that caught nothing.
- **Committing every captured snapshot.** A snapshot of a producer bug would fail every PR forever.

## What a `pr` run trusts

A `pr` run executes the PR's code, chosen by whoever dispatches it. `main` is unprotected, so the risk that
matters is a write token, more than the read-only R2 key.

- **Trusted with the R2 secrets:** the code of a PR whose head is in this repository. A fork PR is refused before
  any of its code runs. This limits Prod Check only; forks can still open PRs.
- **Not trusted with the repository:** the job that runs code (`npm ci`, `prod:check`, `fixture:refresh`) has a
  read-only token and does not persist it. The jobs with a write token run no code from the checkout or npm.
- **Not trusted with the cache:** the workflow sets `cache-mode: none`. A dispatched run on the default branch can
  otherwise save caches that later privileged jobs restore.
- **Not trusted as files:** artifacts are downloaded outside the checkout, by a release that keeps zip entries inside
  the target folder, and only the expected fixture path is staged.
- **Not trusted as text:** the report reaches the comment job as an artifact and is posted as an indented code block.
  Its verdict is still the PR code's own claim.

Requiring approval for `pr` runs (environment reviewers) was rejected: it mainly protects the read-only key and adds
a click to every run.

## Consequences

Prod data enters CI only when it caught something. The check no longer needs an operator's laptop, but it needs
the two repository secrets; a run without them fails naming them. Automatic triggering is deferred until manual
use shows a need. This supersedes the "never in CI" wording for the prod check that ADR-0005 and the verification docs carried;
"never on a schedule" still holds.
