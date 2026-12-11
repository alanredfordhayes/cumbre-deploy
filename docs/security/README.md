# Security Documentation

Threat models, security policies, and audit evidence for Dokploy maintainers.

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

Describe the assets, trust boundaries, and controls that protect a self-hosted deployment platform.

## Features

- Map threats and mitigations.
- Track control verification and remediation.
- Document security policy decisions and exceptions.

## Tech Stack

Use the [OWASP Threat Modeling guide](https://owasp.org/www-community/Threat_Modeling) as a reference and the repository [security policy](../../SECURITY.md) for reporting.

## Architecture

Review boundaries between users, the application API, deployment hosts, registries, and third-party credentials.

## Project Structure

Keep threat models, policies, and security audit summaries here. Cross-folder documentation reviews belong in [audits](../audits/README.md).

## Getting Started

Start by identifying assets and entry points. Tie each mitigation to a test, configuration, or operating procedure.

## Configuration

Record security-sensitive defaults, permission expectations, and how secrets are referenced. Document names and locations, not values.

## Security

Report suspected vulnerabilities through the private channel in the [security policy](../../SECURITY.md), not in a public issue or pull request.

### Management plane and secrets

- Complete first-owner setup on a restricted network. Require HTTPS for regular management traffic and block direct access to the panel port when using a reverse proxy. Headless mode does not change the network or authorization boundary.
- Use dedicated deployment hosts and restrict elevated provisioning credentials and Docker access. Review service-read grants as well: the [terminal permission check](../../apps/dokploy/server/wss/authorize.ts) can authorize a shell for the relevant service.
- Supply a unique authentication secret via `BETTER_AUTH_SECRET` or `BETTER_AUTH_SECRET_FILE`, and configure database credentials through `DATABASE_URL` or the supported Docker secret `POSTGRES_PASSWORD_FILE` and connection settings. The example production env is not a complete configuration. For an existing instance, review the [auth secret migration entrypoint](../../apps/dokploy/scripts/migrate-auth-secret.ts) and back up the database before changing the authentication secret.
- Treat token-bearing webhook URLs as credentials. Redact them and database URLs from logs, and replace exposed tokens. Use the [integration guide](../integration/README.md#api-contracts) for the distinction between REST and webhook authentication.
- Review destinations and retention before enabling log or metric exports. Cloud UI product analytics and eligible-session replay are separate from workload telemetry; consult the [Cloud analytics configuration](../../apps/dokploy/src/components/shared/analytics.tsx) for current behavior.

## How to Contribute?

Request security review for changes involving authentication, secrets, host access, or tenant isolation.

## What's Next?

Prioritize threat models for host access and credential boundaries.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
