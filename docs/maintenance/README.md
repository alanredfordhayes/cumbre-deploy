# Maintenance Documentation

Runbooks, support procedures, and maintenance schedules for Dokploy operators.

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

Make routine and recovery tasks safe to repeat and explicit about when to stop or escalate.

## Features

- Write runbooks with preflight checks and expected outputs.
- Define support triage and escalation.
- Track recurring maintenance and restore drills.

## Tech Stack

Reference [Docker documentation](https://docs.docker.com/) and the [public Dokploy docs](https://docs.dokploy.com) when a procedure depends on platform behavior.

## Architecture

Each runbook should connect its trigger to decision points, recovery actions, verification, and escalation.

## Project Structure

Keep reusable runbooks and schedules here. Link [release procedures](../deployment/README.md) and [incident records](../incidents/README.md) where relevant.

## Getting Started

Use the [rollout and recovery checklist](../deployment/setup-and-release.md#before-and-after-rollout) before maintenance that changes the running version or schema. Keep backup keys separately and rehearse data restoration rather than relying on application image rollback.

Select a routine task or alert. Write the required access, preflight checks, stop conditions, steps, and expected recovery evidence.

## Configuration

Record environment scope, maintenance window, owner, and assumptions about access or backup availability.

## Security

Confirm the target before destructive actions. Keep credentials out of commands and scrub sensitive outputs before attaching them to support tickets.

## How to Contribute?

Test changed runbooks in a disposable environment and update their verification date and escalation contacts.

## What's Next?

Prioritize backup verification, restore drills, and incident escalation runbooks.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
