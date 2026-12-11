# Deployment Documentation

CI/CD, release procedures, and environment references for Dokploy operators and maintainers.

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

Document how Dokploy itself is built, released, upgraded, and rolled back. For end-user installation and usage, see the [public docs](https://docs.dokploy.com).

## Features

- Map CI jobs to build outputs and release stages.
- Record environment prerequisites and promotion checks.
- Describe upgrade validation and rollback criteria.

## Tech Stack

Builds and CI references include [Docker](https://docs.docker.com/), the repository [Dockerfile](../../Dockerfile), and [GitHub Actions workflows](../../.github/workflows/).

## Architecture

Trace a revision through validation, image publication, deployment, and post-deploy verification. Identify who decides whether to halt or roll back.

## Project Structure

Keep deployment guides and environment references here. Executable CI configuration lives in [`.github/workflows/`](../../.github/workflows/).

## Getting Started

Use the [setup, release, and recovery checklist](setup-and-release.md) to prepare local Docker setup, verify a candidate image, and plan rollback and restore.

For the proposed Bun/Astro and self-hosted SQLite migration, see the [production migration roadmap](bun-astro-sqlite-roadmap.md). It is not a current installation guide.

Identify the target environment and immutable artifact, confirm prerequisites, and review validation and rollback steps before making a change.

## Configuration

Document image tags or digests, configuration sources, and environment-specific requirements; distinguish defaults from overrides.

## Security

Reference secret names, never values. Use the minimum deployment permissions and keep production approval and rollback controls documented.

## How to Contribute?

Update the release instructions when build outputs, configuration, or upgrade behavior changes. Link the verification run.

## What's Next?

Map release workflows to the artifacts they publish and document how upgrade checks gate a release.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
