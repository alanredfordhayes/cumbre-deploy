# Project Documentation

Planning and decision tracking for Dokploy maintainers and contributors.

## Table of Contents

- [About](#about)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Reading order](#reading-order)
- [Reconciliation](#reconciliation)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Security](#security)
- [How to Contribute?](#how-to-contribute)
- [What's Next?](#whats-next)
- [License](#license)
- [Acknowledgements](#acknowledgements)
- [Author](#author)

## About

This is the canonical home for the execution plan, issue log, risk register, roadmap, intent queue, and research log. Keep planning decisions here and link to technical evidence in the relevant docs folder.

## Features

- Record milestones and acceptance criteria.
- Triage issues and risks with owners and review dates.
- Record roadmap priorities without treating them as release promises.

## Tech Stack

Use Markdown for planning records and link to relevant [GitHub issues](https://github.com/dokploy/dokploy/issues) and pull requests.

## Architecture

The roadmap sets direction, the plan defines delivery, and the issue and risk registers track what could change either.

## Project Structure

| File | Holds | Owning skill | Status |
|---|---|---|---|
| [plan.md](plan.md) | Execution scope, tasks, and acceptance | `update-project` | Bootstrap and application audit recorded |
| [issue.md](issue.md) | Findings, impact, and resolution | `update-project`, `maintain` | Bootstrap finding resolved; one application issue open |
| [risk.md](risk.md) | Likelihood, impact, mitigation, and contingency | `update-project`, `maintain` | Documentation drift monitored; two audit risks open |
| [roadmap.md](roadmap.md) | Current milestone and proposed follow-ups | `update-project` | Migration phases and production gates proposed; no release commitments |
| [intent.md](intent.md) | Approved requests and verifiable acceptance criteria | `plan`, `maintain` | Bootstrap closed; migration implementation in progress |
| [RESEARCH.md](RESEARCH.md) | Research questions, findings, and sources | `web-research` | Primary sources checked for the migration roadmap; implementation claims pending |
| [README.md](README.md) | Artifact ownership, status, and reading order | `plan` | Current |

## Reading order

1. Read [intent.md](intent.md) for the requested outcome and acceptance check.
2. Read [RESEARCH.md](RESEARCH.md) for evidence or questions that constrain the decision.
3. Read [roadmap.md](roadmap.md) for the milestone, then [plan.md](plan.md) for scope and delivery steps.
4. Consult [issue.md](issue.md) for known problems and [risk.md](risk.md) for uncertainties and contingencies.

## Reconciliation

When a decision changes, update the source record and its linked plan or roadmap entries in the same pull request. Keep IDs and statuses in sync, and close issues and intents only after their acceptance checks pass.

The [application audit](../audits/2026-12-08-application-audit.md) is the evidence record for ISS-0002, RSK-002, and RSK-003. Documentation changes do not close those runtime and release follow-ups.

The [migration roadmap review](prove/claims/dokploy-migration-roadmap-gates.md) records independent acceptance of the documented gates. Implementation and production gates remain open.

## Getting Started

For a new change, capture the request and acceptance check in [intent.md](intent.md) before scoping work in [plan.md](plan.md). Record confirmed problems in [issue.md](issue.md) and uncertainties in [risk.md](risk.md).

## Configuration

Use consistent status labels and dates. Separate a committed milestone from a proposed roadmap item.

## Security

Do not file undisclosed vulnerabilities in public issues or planning records. Use the [security policy](../../SECURITY.md).

## How to Contribute?

Update an artifact in the same pull request as the decision it records. Link related design, test, or release evidence.

## What's Next?

Populate the artifacts when the next project change is approved. Keep proposed follow-ups separate from release commitments.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
