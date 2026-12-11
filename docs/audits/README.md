# Documentation Audits

Cross-folder documentation consistency reviews for Dokploy maintainers.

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

Use an audit to compare claims across docs and against implementation or release evidence. Record findings separately from the documents they affect.

- [2026-12-08 Technology stack audit](2026-12-08-tech-stack-audit.md) — resolved versions, runtime and build dependencies, support status, and upgrade priorities.
- [2026-12-08 Dokploy application audit](2026-12-08-application-audit.md) — runtime, setup, release, testing, and security findings.

## Features

- Check links, terminology, ownership, and version assumptions.
- Record conflicting claims with their source locations.
- Track fixes and verify them before closing findings.

## Tech Stack

Use Git diffs and a Markdown link checker for mechanical checks; confirm behavioral claims against code, configuration, or test evidence.

## Architecture

Read related documents as a set, identify the source of truth, and reconcile references instead of copying the canonical text into multiple folders.

## Project Structure

Keep dated audit reports here. Security-specific reports belong in [security](../security/README.md) or the appropriate restricted location.

## Getting Started

Define the audit scope and record the revision reviewed. For each finding, include the location, evidence, impact, and proposed correction.

## Configuration

Set scope, acceptance criteria, severity, and version assumptions before comparing documents.

## Security

Do not reproduce secret values or privately reported vulnerability details in an audit report.

## How to Contribute?

Route findings to the relevant document owner and link the correction and verification evidence.

## What's Next?

Check the deployment, maintenance, and incident guidance together for consistent rollback instructions.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
