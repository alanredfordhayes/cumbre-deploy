# Instrumentation Documentation

Signal definitions and setup for developers adding logs, traces, or metrics to Dokploy.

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

Record how each signal is produced, correlated, and collected before operators rely on it.

## Features

- Specify structured log fields and correlation identifiers.
- Define trace spans and propagation boundaries.
- Define metrics, units, types, and allowed dimensions.

## Tech Stack

See [OpenTelemetry](https://opentelemetry.io/docs/) for telemetry conventions. Inspect the [monitoring application](../../apps/monitoring/) for the current workspace implementation.

## Architecture

For each signal, trace the path from the emitting component through collection and onward to its consumer.

## Project Structure

Keep logging and tracing setup plus metric definitions here. Dashboard and alert definitions belong in [observability](../observability/README.md).

## Getting Started

Start with one operator question. Add the smallest signal that answers it and verify the emitted data in a test environment.

## Configuration

Document sampling, collection endpoints, retention dependencies, and acceptable label cardinality where applicable.

## Security

Exclude credentials and sensitive payloads. Prefer bounded, non-sensitive attributes to full URLs, commands, or identifiers.

## How to Contribute?

Document the signal and its expected volume in the same change that introduces it. Note migration steps if an existing field changes.

## What's Next?

Inventory the signals needed to correlate a deployment request with its final result.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
