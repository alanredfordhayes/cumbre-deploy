# Service Level Indicators and Objectives

Reliability specifications for Dokploy service owners and operators.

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

Define how to measure the success of critical user journeys (CUJs), what level is acceptable, and when to intervene.

## Features

- Define eligible events, good events, and exclusions for each SLI.
- Document SLO targets, measurement windows, and error budgets.
- Specify burn-rate alerts and their response actions.

## Tech Stack

Use the [Google SRE Workbook](https://sre.google/workbook/implementing-slos/) for methodology and link the exact queries used in each environment.

## Architecture

A user journey defines success; an SLI measures it; the SLO sets the target; the error budget and burn rate guide response.

## Project Structure

Keep CUJs, indicator specs, targets, and error-budget policies here. Link operational dashboard and notification details from [observability](../observability/README.md).

## Getting Started

Choose one user journey. Define a good outcome, identify a reliable source of events, and validate both numerator and denominator before setting a target.

## Configuration

Specify the measurement window, minimum traffic assumptions, treatment of missing data, and burn-rate evaluation windows.

## Security

Prefer aggregate data for reliability tracking. Keep customer identifiers and secrets out of alert queries and messages.

## How to Contribute?

Review changes to thresholds or exclusions with service owners and record how they affect historical comparisons.

## What's Next?

Draft a candidate SLI for a completed deployment and validate its event coverage before proposing an SLO.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
