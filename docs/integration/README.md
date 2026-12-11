# Integration Documentation

API contracts, partner references, and third-party integration notes for Dokploy developers.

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

Describe what external systems can rely on when calling Dokploy or exchanging events with it.

## Features

- Record request and response contracts, authentication, and error handling.
- Describe provider setup and webhook behavior where applicable.
- Capture compatibility and migration notes.

## Tech Stack

Use [OpenAPI](https://spec.openapis.org/oas/latest.html) for HTTP contracts; consult the repository [OpenAPI document](../../openapi.json).

## Architecture

Describe caller, API or webhook boundary, and external provider. Document timeout, retry, and idempotency assumptions when applicable.

## Project Structure

Keep integration and partner guides here. The [main app REST handler](../../apps/dokploy/server/routes/openapi.ts) serves the public API; [`apps/api`](../../apps/api/README.md) is the internal Cloud deployment service.

## Getting Started

Choose an endpoint or provider flow. Confirm the supported contract and validate a sanitized example against a test environment.

### API contracts

[`openapi.json`](../../openapi.json) is the OpenAPI 3.1 reference emitted by the [main app generator](../../apps/dokploy/scripts/generate-openapi.ts) and used by the [sync workflow](../../.github/workflows/sync-openapi-docs.yml). [`api-1.json`](../../api-1.json) is a separate OpenAPI 3.0 artifact, not the current generator output. Neither a parsed file nor a resolved reference proves that a deployed endpoint conforms.

The REST adapter checks request credentials. Webhooks are a separate boundary: the GitHub App deployment handler verifies signatures; the Compose deployment handler uses a token in the URL and checks that autodeploy is enabled. Do not assume that all providers use the same authentication mechanism. Use the [security guide](../security/README.md#management-plane-and-secrets) for token handling.

## Configuration

Document supported versions, endpoint or callback configuration, and required provider settings without exposing live values.

## Security

Document required permissions, token handling, and webhook authenticity checks. Use placeholder credentials in all examples.

## How to Contribute?

Update docs and contract examples when behavior changes, and flag breaking changes with a migration path.

## What's Next?

Inventory provider setup guides and add examples for authentication and common errors.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
