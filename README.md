# Dataverse Web Resources Template

A starter for JavaScript, HTML, CSS, and image web resources in Dynamics 365 and Power Apps model-driven apps. TypeScript entry points build into standalone browser scripts that expose the handlers Dataverse calls.

## Get started

1. Create a repository from this template or clone it.
2. Install Node.js 22 LTS (22.13 or later), then run `npm ci`.
3. Run `npm run validate` to check the committed types, run lint and tests, and build the resources.

The examples use a synthetic Account metadata snapshot. They build and test without signing in to Dataverse.

See the [usage guide](docs/usage.md) and quickstarts for [building web resources](docs/build-web-resources.md), [using ES modules](docs/use-esm.md), and [writing tests](docs/write-tests.md).

## Work with your Dataverse app

The usage guide covers [generating form types](docs/usage.md#generate-form-declarations), [deploying to development](docs/usage.md#deploy-web-resources-to-development), [registering handlers](docs/usage.md#register-the-example-handlers), [debugging with the local proxy](docs/usage.md#debug-in-a-model-driven-app), and [CI deployments](docs/usage.md#deploy-from-github-actions-or-azure-pipelines).
