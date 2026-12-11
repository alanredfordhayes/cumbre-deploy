# Quality Assurance Documentation

Test plans, test cases, and quality reports for reviewers and release testers.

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

Use this folder to record what was checked on a particular build and whether the evidence supports release readiness.

## Features

- Document manual and exploratory test cases.
- Record expected and actual results.
- Triage defects and note release blockers.

## Tech Stack

Use Markdown for cases and link to [pull-request CI](../../.github/workflows/pull-request.yml) for automated evidence.

## Architecture

Tie each quality report to a build, a test plan, and defect or waiver decisions; keep reusable coverage criteria in [test strategy](../test/README.md).

## Project Structure

Keep plans, cases, and reports here. Put automated test source beside its owning application or package.

## Getting Started

Use the [test verification matrix](../test/README.md#verification-boundaries) to separate pull-request checks from real Docker integration, candidate upgrade, and recovery checks. Record skips and environment limitations in any quality report.

Pick a build and environment, then record the scenario, prerequisites, steps, expected result, and observed result.

## Configuration

Record the commit or image tag, browser or platform, and any flags or fixtures that affect the result.

## Security

Test with synthetic accounts and remove credentials, tokens, and customer data from evidence.

## How to Contribute?

Add a case for each regression that needs repeatable manual verification; link its fix and last known result.

## What's Next?

Define a smoke checklist for deployment, rollback, and upgrade readiness.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
