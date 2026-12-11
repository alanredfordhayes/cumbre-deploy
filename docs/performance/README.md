# Performance Documentation

Benchmarks, profiles, and optimization notes for Dokploy contributors and operators.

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

Use this folder to distinguish measured bottlenecks from suspected ones and to record how changes affect representative workloads.

## Features

- Describe benchmark workloads and baselines.
- Summarize profiles alongside the observed bottleneck.
- Record before-and-after results, including regressions and tradeoffs.

## Tech Stack

Use the [Node.js performance APIs](https://nodejs.org/api/perf_hooks.html) for scoped timings and deployment-host metrics for resource pressure.

## Architecture

Separate control-plane work, build work, and workload runtime so each result can be attributed to the right component.

## Project Structure

Keep benchmark summaries, profiling notes, and optimization decisions here. Link time-series views from [observability](../observability/README.md).

## Getting Started

Choose one operation, establish a baseline under a fixed workload, and rerun it after changing one variable.

## Configuration

Record the commit, runtime version, host capacity, dataset size, concurrency, warm-up, and sampling window.

## Security

Use sanitized workloads; traces, heap snapshots, and profiles may contain credentials or customer data.

## How to Contribute?

Include repeatable commands and report variability, not just the best run.

## What's Next?

Establish baselines for deployment latency and build resource consumption.

## License

[Apache License 2.0](../../LICENSE.MD) applies outside the `/proprietary` exception described in the repository license.

## Acknowledgements

[Dokploy contributors](https://github.com/dokploy/dokploy/graphs/contributors) maintain the project and its supporting documentation.

## Author

Maintained by the [Dokploy project](https://dokploy.com). See the [contribution guide](../../CONTRIBUTING.md) for review and the [security policy](../../SECURITY.md) for private reports.
