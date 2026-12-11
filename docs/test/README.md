# Test Strategy and Evaluation

Coverage strategy and repeatable evaluation guidance for Dokploy contributors.

## Table of Contents

- [About](#about)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Security](#security)
- [How to Contribute?](#how-to-contribute)
- [What's Next?](#whats-next)
- [License](#license)
- [Acknowledgements](#acknowledgements)
- [Author](#author)

## About

Use this folder to decide which risks are tested at each layer and to explain how to reproduce or interpret evaluations.

## Features

- Map product risks to test layers and coverage gaps.
- Define evaluation fixtures and pass criteria.
- Keep an eval runbook and a dated run log.

## Tech Stack

The [workspace scripts](../../package.json) expose `pnpm test` and `pnpm test:real`; use the [pnpm docs](https://pnpm.io/) for workspace command syntax.

## Architecture

Favor fast checks for isolated logic and use integration checks for boundaries. Keep release-specific verification evidence in [QA](../qa/README.md).

## Project Structure

Keep strategy, coverage maps, eval logs, and eval runbooks here. Link test source and [CI workflows](../../.github/workflows/) rather than copying them.

## Getting Started

Follow the [development setup](../../CONTRIBUTING.md), choose the smallest check that exercises the risk, then confirm prerequisites before running environment-dependent tests.

### Verification boundaries

| Check | How to run or locate it | What it establishes |
| --- | --- | --- |
| PR build, default tests, typecheck | [Pull request workflow](../../.github/workflows/pull-request.yml) | Configured build and static/test checks; not production migration or upgrade readiness. |
| Default Vitest | `pnpm test --run` from the workspace root, after installing pinned dependencies | [Configured selection](../../apps/dokploy/__test__/vitest.config.ts) of `.test.ts` files; excludes `.real.test.ts` and the tracked TSX test. PostgreSQL is mocked in setup. |
| Real Vitest integration tests | `pnpm test:real` on a disposable Docker host | Docker, Git, and builder integration cases. Check the results for skips; a green summary alone does not guarantee all cases ran. |
| Upgrade and restore | [Manual upgrade workflow](../../.github/workflows/upgrade-integration-test.yml) and [deployment checklist](../deployment/setup-and-release.md#before-and-after-rollout) | Requires a running disposable environment. Verify the candidate digest, schema and preserved data, and rehearse a restore separately. |

For the latest executed checks and limitations, see the [application audit](../audits/2026-12-08-application-audit.md#checks-run).

## Configuration

Record test command, dependency versions, fixture version, and any seed or environment setting needed to reproduce the result.

## Security

Use disposable environments for tests that modify infrastructure. Never use production credentials or datasets.

## How to Contribute?

For each new failure mode, add a regression check or explain the gap and who will address it.

## What's Next?

Map deploy, rollback, and upgrade behavior to the checks that cover them.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
