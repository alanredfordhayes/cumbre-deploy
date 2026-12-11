# Data Documentation

Data models, schemas, dictionaries, and pipeline notes for Dokploy contributors and operators.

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

Organize by business domain or dataset type, not by team. Make the meaning, origin, and lifecycle of the data explicit.

## Features

- Describe entities, fields, constraints, and relationships.
- Reference schema migrations and compatibility constraints.
- Document data lineage, retention, and ETL or backfill procedures.

## Tech Stack

Reference [PostgreSQL documentation](https://www.postgresql.org/docs/) for database behavior where applicable, and link schema definitions and migrations as the implementation source of truth.

## Architecture

Trace data from source through storage and transformations to consumers. Identify where it crosses trust boundaries or is deleted.

## Project Structure

Add subfolders by domain, such as `deployments/`, or by dataset type, such as `telemetry/`, when there is material to document. Link related [designs](../design/README.md).

## Getting Started

Choose a domain or dataset. Record its purpose, key fields, source of truth, consumers, and lifecycle before adding examples.

## Configuration

Record schema version, compatibility rules, retention periods, and relevant job settings without copying environment credentials.

## Security

Classify sensitive fields and document access and deletion requirements. Use synthetic examples, not production records.

## How to Contribute?

Update the dictionary and migration notes alongside schema changes. Verify existing consumers before changing field semantics.

## What's Next?

Start a dictionary for deployment records and document their key relationships and retention requirements.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
