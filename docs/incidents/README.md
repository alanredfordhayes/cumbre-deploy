# Incident Records

Timelines, mitigation notes, root cause analysis, and retrospectives for Dokploy responders.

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

Keep a record of what happened and what will change without assuming every incident has a single cause.

## Features

- Track impact and a timeline with time zones.
- Record mitigation attempts and recovery verification.
- Assign follow-up actions with owners and due dates.

## Tech Stack

Use Markdown for the retrospective and link approved evidence from [observability](../observability/README.md) or tracked follow-up issues.

## Architecture

Capture facts during response. After recovery, use the evidence to distinguish direct causes, contributing factors, and unknowns.

## Project Structure

Keep one record per incident here. Put repeatable procedures in [maintenance](../maintenance/README.md) and track broader risks in [project](../project/README.md).

## Getting Started

Record the first known impact and detection time. Append decisions and outcome checks as the response proceeds.

## Configuration

Record the affected environment, build or image, service scope, time zone, and impact measurement source.

## Security

Redact customer data and secrets. Handle security incidents through the access restrictions and reporting channels in the [security policy](../../SECURITY.md).

## How to Contribute?

Review each retrospective with responders; distinguish verified facts from hypotheses and track each action to closure.

## What's Next?

Use these fields in the next retrospective and feed repeated response steps back into runbooks.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
