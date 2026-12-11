# Design Documentation

Technical and product design references for people changing Dokploy.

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

Capture why a design was chosen, what contracts it establishes, and how it will be verified.

## Features

- Record architecture and domain models (SAD/HLD, DDD).
- Capture UI/UX, interfaces (ICD/API), and implementation design (SDD/LLD).
- Link verification plans (SVP/STP), requirements traceability (RTM), and test-driven design (TDD) outputs.

## Tech Stack

Use [Mermaid](https://mermaid.js.org/) for reviewable diagrams and [OpenAPI](https://spec.openapis.org/oas/latest.html) for HTTP interfaces.

## Architecture

Describe component responsibilities and trust boundaries first, then trace a representative request or job across them.

## Project Structure

Keep design records here. Link [integration contracts](../integration/README.md), [security reviews](../security/README.md), and [test strategy](../test/README.md) rather than duplicating them.

## Getting Started

Start with the [runtime architecture](runtime-architecture.md) for the main application, self-hosted and Cloud services, and API boundaries.

Start with the problem, constraints, and alternatives; add a diagram only if it clarifies a boundary or workflow.

## Configuration

List assumptions that vary by deployment or release, including feature flags and compatibility constraints.

## Security

Identify trust boundaries, privileged operations, and where secrets or tenant data flow. Link the corresponding threat model.

## How to Contribute?

Update the design with the implementation when a boundary or contract changes. Record superseded decisions without deleting their rationale.

## What's Next?

Document the key deployment control flow and trace its requirements to verification.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
