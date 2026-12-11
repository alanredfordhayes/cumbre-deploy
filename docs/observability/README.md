# Observability Documentation

Dashboards, alert definitions, and investigation guidance for Dokploy operators.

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

Help operators determine what tenants are experiencing, where a failure is occurring, and who should respond.

## Features

- Index dashboards by operator question.
- Record alert conditions and response owners.
- Link service health views to their SLI definitions.

## Tech Stack

Use the [monitoring application](../../apps/monitoring/) as a starting point and record the actual dashboard, query, and notification tools used by each environment.

## Architecture

Emitted signals feed views and alert rules; alerts direct responders to [maintenance runbooks](../maintenance/README.md).

## Project Structure

Keep dashboard and alert references here; link [instrumentation](../instrumentation/README.md) for signal definitions and [SLI/SLO](../sli/README.md) for targets.

## Getting Started

Pick a failure mode, build the query that detects it, and validate the alert and response link in a test environment.

## Configuration

Document data source, environment, query window, threshold, notification route, and alert owner.

## Security

Restrict access to telemetry and do not place sensitive labels or payloads in alert notifications.

## How to Contribute?

Update dashboard and alert references when signal names or runbook links change. Retire obsolete alerts.

## What's Next?

Inventory views for platform health and deployment outcomes, and identify missing response runbooks.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
