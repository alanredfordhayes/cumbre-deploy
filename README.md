# Dokploy

[![Dokploy logo](.github/sponsors/logo.png)](https://dokploy.com)

**Deploy applications and databases on infrastructure you control.**

Dokploy is a self-hostable platform as a service for developers, operations teams, and AI agents. Manage applications, databases, and servers from a dashboard, CLI, or API.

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

Dokploy gives teams a consistent way to move code or container images into running services without building their own deployment platform. It brings builds, routing, database management, and day-to-day operations together while letting teams choose where workloads run. [Dokploy Cloud](https://app.dokploy.com) is available if you don't want to manage the platform yourself.

## Features

- **Applications**: Deploy any type of application (Node.js, PHP, Python, Go, Ruby, etc.) using Nixpacks, Railpack, Heroku or Paketo Buildpacks, a Dockerfile, or as a static site.
- **Git & Image Sources**: Deploy from GitHub, GitLab, Bitbucket, Gitea, a Git repository, a Docker image, or an upload. Configure automatic deploys on push where supported.
- **Preview Deployments**: Get an isolated preview deployment for every GitHub pull request.
- **Rollbacks**: Redeploy a retained application image and its saved configuration when a rollback registry is configured. This does not restore databases or volumes.
- **Databases**: Create and manage databases with support for PostgreSQL, MySQL, MariaDB, MongoDB, Redis, and libSQL.
- **Backups**: Schedule backups of databases, Docker volumes, and Dokploy itself to S3-compatible storage. Encrypted restores require the original destination key; stop services using a volume before restoring it.
- **Docker Compose**: Native support for Docker Compose and Docker Swarm stacks to manage complex applications.
- **Templates**: Deploy open-source templates (Plausible, Pocketbase, Calcom, etc.) with a single click +700 Templates.
- **AI Assistant**: Describe what you want to run and get a ready-to-deploy setup, or let AI analyze your logs, using your own AI provider.
- **Domains & HTTPS**: Route traffic with Traefik, with automatic Let's Encrypt certificates, custom certificates, redirects, basic auth, and middlewares.
- **DNS Providers**: Manage DNS records in Cloudflare, Route 53, OVH, Porkbun, and Infomaniak from the dashboard.
- **Projects & Environments**: Organize services into projects with separate environments (production, staging, etc.), and duplicate, export, or import them.
- **Environment Variables & Secrets**: Shared project and environment variables encrypted at rest, with secrets pulled from HashiCorp Vault, Infisical, AWS Secrets Manager, AWS Parameter Store, Doppler, Azure Key Vault, Scaleway, or Phase.
- **Volumes, Ports & Networks**: Manage mounts, published ports, and custom Docker networks for every service.
- **Patches**: Modify files in your repository at build time without touching the source.
- **Schedules**: Run cron jobs inside your applications, compose services, or directly on your servers.
- **Real-time Monitoring**: Monitor CPU, memory, storage, and network usage for every resource, plus Traefik request logs.
- **Logs & Metrics**: Export container logs and host/container metrics to configured providers such as Grafana, Datadog, New Relic, or AWS CloudWatch. Choose destinations per target.
- **Docker Management**: Manage containers, images, and volumes and, with the required permissions, open interactive container terminals.
- **Notifications**: Get notified about deployments, backups, and server events via Slack, Discord, Telegram, Email, Resend, Gotify, Ntfy, Pushover, Mattermost, Microsoft Teams, Lark, or a custom webhook.
- **Multi Server**: Deploy to remote servers, offload builds to dedicated build servers, move services between servers, and harden them with Fail2ban and SSH settings.
- **Multi Node & High Availability**: Scale applications across multiple nodes using Docker Swarm and run stateless apps with high availability.
- **Sandboxes**: Launch ephemeral, isolated containers on demand through the API.
- **Built for AI Agents**: Let agents like Claude, Cursor, or Codex deploy and operate your infrastructure through the official [MCP server](https://github.com/Dokploy/mcp), which exposes the Dokploy API as tools.
- **CLI/API/SDK**: Use the [CLI](https://github.com/Dokploy/cli), [REST API](openapi.json), or [TypeScript SDK](https://github.com/Dokploy/sdk). Set `DOKPLOY_HEADLESS=true` to disable the web UI without disabling API or WebSocket handlers.
- **Users & Permissions**: Invite your team to organizations with owner, admin, and member roles, plus custom roles (Enterprise).
- **Authentication**: Secure accounts with 2FA and passkeys, plus SSO (OIDC/SAML), SCIM provisioning, and SSO-protected services via forward auth (Enterprise).
- **Audit Logs & Whitelabeling**: Track every action in your organization and brand Dokploy as your own (Enterprise).
- **Self-Hosted**: Self-host Dokploy on your VPS.

## Tech Stack

- **Main application:** [TypeScript](https://www.typescriptlang.org/docs/), [React](https://react.dev/), [TanStack Start](https://tanstack.com/start/latest), [Vite](https://vite.dev/), and [tRPC](https://trpc.io/docs) on a custom Node HTTP server. [Next.js](https://nextjs.org/docs) is used by a separate workspace app, not the published Dokploy images.
- **Control-plane data:** [PostgreSQL](https://www.postgresql.org/docs/) and [Drizzle ORM](https://orm.drizzle.team/docs/overview).
- **Workloads and ingress:** [Docker](https://docs.docker.com/), [Docker Swarm](https://docs.docker.com/engine/swarm/), and [Traefik](https://doc.traefik.io/traefik/).
- **Monitoring and development:** [Go](https://go.dev/doc/) for the monitoring service; [Node.js](https://nodejs.org/en/docs), [pnpm](https://pnpm.io/), and [Biome](https://biomejs.dev/) for the JavaScript workspace.

## Architecture

Both the self-hosted and cloud images build `apps/dokploy`. Its Node server serves the dashboard, tRPC, and public OpenAPI REST routes. In a standard self-hosted install, this process also runs the in-memory deployment queue and schedules. Deployments build or pull an image and start workloads through Docker; Traefik handles ingress and PostgreSQL stores platform state.

Cloud deployments can delegate to an internal Inngest service and a separate Redis-backed scheduler. The Go collector is an optional service for historical metrics, not a prerequisite for the self-hosted app. See the [runtime and deployment map](docs/design/runtime-architecture.md).

## Project Structure

```text
apps/
  dokploy/       Main application: dashboard, HTTP server, and public API
  dokploy-next/  Separate Next.js app; not the image build target
  api/           Internal cloud deployment service (Inngest)
  monitoring/    Optional Go metrics collector
  schedules/     Internal cloud scheduler (BullMQ and Redis)
packages/
  server/        Shared server library
docs/
  project/       Planning, decisions, and roadmap
scripts/         Repository scripts
.github/
  workflows/     CI and release workflows
```

## Getting Started

**Self-host:** Review the [installation documentation](https://docs.dokploy.com) for supported hosts and networking. For production, start from a [published stable release](https://github.com/Dokploy/dokploy/releases) and record the version or image digest. The quick installer below is not version-pinned; review it before running it on a VPS you administer.

```bash
curl -sSL https://dokploy.com/install.sh | bash
```

For a walkthrough, watch the [installation video](https://youtu.be/mznYKPvhcfw).

**Local development:** From the repository root, use the versions pinned in [`.nvmrc`](.nvmrc) and [`package.json`](package.json), with a running [Docker daemon](GUIDES.md#docker). Use a disposable Docker host or VM: setup changes Docker Swarm and networking, configures Traefik, starts PostgreSQL, and runs migrations. Verify the selected Docker context and database target before setup.

```bash
pnpm install --frozen-lockfile
cp -n apps/dokploy/.env.example apps/dokploy/.env
pnpm run server:script
pnpm run dokploy:setup
pnpm run dokploy:dev
```

Open [http://localhost:3000](http://localhost:3000).

## Configuration

- **Local development:** Start with the [development environment template](apps/dokploy/.env.example). It defines `DATABASE_URL`, `PORT`, and `NODE_ENV`. The HTTP server binds to `0.0.0.0:3000` by default; use `HOST` and `PORT` to change that.
- **Production:** The [production environment template](apps/dokploy/.env.production.example) is not a complete deployment configuration. Configure database and authentication secrets at runtime using the [security guide](docs/security/README.md#management-plane-and-secrets).
- **Headless mode:** Set `DOKPLOY_HEADLESS=true` to disable the dashboard in the main server. This is not a network or authorization boundary; REST and WebSocket handlers remain available.

Keep real credentials out of version control. Configuration and rollout notes belong in [deployment documentation](docs/deployment/README.md).

## Security

Complete first-owner setup on a restricted network. For regular use, serve the management plane over HTTPS and block direct access to the panel port when using a proxy. Docker socket access and terminal permissions are privileged; service-scoped read access can include an interactive shell. Keep API keys, provisioning credentials, and token-bearing webhook URLs out of logs. Report vulnerabilities privately through the [security policy](SECURITY.md).

## How to Contribute?

Read the [contribution guide](CONTRIBUTING.md) and discuss substantial proposals in [GitHub Issues](https://github.com/dokploy/dokploy/issues) before starting. Target `canary` for pull requests, use [Conventional Commits](https://www.conventionalcommits.org/), run the relevant tests locally, and update affected docs. Use the [Discord community](https://discord.gg/2tBnJ3jDJc) for help and discussion, and keep feedback respectful and focused on the work.

Pull-request CI runs build, default tests, and type checking. Use `pnpm test --run` for the default Vitest suite and `pnpm test:real` for the Docker/Git/builder integration suite in a disposable environment. The upgrade workflow is manual; a passing pull-request check does not establish upgrade or restore readiness.

## What's Next?

See the [application audit](docs/audits/2026-12-08-application-audit.md) for verified source findings, check results, and runtime follow-ups. The [roadmap](docs/project/roadmap.md), [execution plan](docs/project/plan.md), [issue log](docs/project/issue.md), and [risk register](docs/project/risk.md) track project work, not release promises.

## License

The repository is licensed under the [Apache License 2.0](LICENSE.MD), except for content under a `/proprietary` directory, if present, which is governed by the [Dokploy Source Available License](LICENSE_PROPRIETARY.md).

## Acknowledgements

Thanks to the [Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors), [GitHub Sponsors](https://github.com/sponsors/Siumauricio), and the Docker and Traefik communities.

## Author

Maintained by Dokploy Technology, Inc. See the [Dokploy website](https://dokploy.com), the [Dokploy GitHub organization](https://github.com/Dokploy), or contact [contact@dokploy.com](mailto:contact@dokploy.com).
