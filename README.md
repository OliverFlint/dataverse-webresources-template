# Dataverse Web Resources Template

A TypeScript starter for JavaScript web resources in Dynamics 365 and Power Apps model-driven apps. Each entry point builds into a standalone browser script and exposes the handlers Dataverse calls.

## Get started

1. Create a repository from this template or clone it.
2. Install Node.js 22 LTS (22.13 or later), then run `npm ci`.
3. Run `npm run validate` to check the committed types, run lint and tests, and build the resources.
4. Set your solution publisher prefix and JavaScript namespace in [config/webresources.json](config/webresources.json). Update the examples and tests as you add your own handlers.

The examples use a synthetic Account metadata snapshot. They build and test without signing in to Dataverse.

## Build and register the examples

| Command                 | Result                                                                          |
| ----------------------- | ------------------------------------------------------------------------------- |
| `npm run build`         | Type-check and write minified scripts to `dist/`                                |
| `npm run build:debug`   | Type-check and write readable scripts with inline source maps                   |
| `npm run dev`           | Watch TypeScript and rebuild debug scripts. Restart after editing the manifest. |
| `npm run typecheck`     | Run the strict TypeScript checker                                               |
| `npm run lint`          | Run ESLint                                                                      |
| `npm run format`        | Apply Prettier formatting                                                       |
| `npm test`              | Run the Vitest suite                                                            |
| `npm run test:watch`    | Rerun tests after edits                                                         |
| `npm run test:coverage` | Run tests and report coverage                                                   |

Each manifest entry maps a TypeScript module to an output file of the same relative path under `dist/`. The Dataverse name is the publisher prefix followed by `_/` and the output path. The global name joins the root namespace and the entry's namespace. `dist/webresources.json` lists those resolved mappings for registration.

Upload the corresponding `dist/js/` file as a JavaScript web resource using the name in the table, configure the handler and publish your customizations. For form events, enable **Pass execution context as first parameter**. For the classic Account main-form command, pass the **PrimaryControl** form context as the first argument. The command opens a dialog with the current account name.

| Dataverse web resource                  | Where to register                 | Function                                   |
| --------------------------------------- | --------------------------------- | ------------------------------------------ |
| `new_/js/forms/account/main.js`         | Account Main form OnLoad          | `Contoso.Forms.Account.Main.onLoad`        |
| `new_/js/forms/account/main.js`         | Account Main form `name` OnChange | `Contoso.Forms.Account.Main.onNameChange`  |
| `new_/js/forms/account/quick-create.js` | Account Quick Create form OnLoad  | `Contoso.Forms.Account.QuickCreate.onLoad` |
| `new_/js/commands/account.js`           | Classic Account main-form command | `Contoso.Commands.Account.showAccountName` |

The main-form example uses the Name and Main Phone columns. The Quick Create example uses Name. Form and command modules use ordinary TypeScript exports. Shared modules are bundled into each consumer. Each script adds its own namespace, preserving existing siblings and rejecting an occupied leaf. Loading the same script twice leaves its handlers registered once.

Microsoft documents [form execution context](https://learn.microsoft.com/en-us/power-apps/developer/model-driven-apps/clientapi/clientapi-execution-context) and [classic command parameters](https://learn.microsoft.com/en-us/power-apps/developer/model-driven-apps/pass-data-page-parameter-ribbon-actions).

## Generate form declarations

XrmTypesGen is pinned to [2.0.0-beta.2](https://github.com/OliverFlint/XrmTypesGen/commit/bd78948a7c8d621d26ae633d8049b7d871fc05e7). Its CLI uses the `generate` subcommand with flags. The JSON input is a versioned metadata snapshot. The web-resource manifest only supplies build settings.

```sh
npm run generate:types
npm run check:types
npm run generate:types:live -- --help
```

The first command replays [config/forms.snapshot.json](config/forms.snapshot.json) and prunes stale generator-owned files. The second verifies the committed output and exits with code 3 for drift. Commit the snapshot, generated `.d.ts` files and `types/generated/.xrmtypesgen.json` together. Put handwritten declarations in `types/custom/`.

The beta emits declarations under `types/generated/Xrm/Forms/<table>/<kind>/` and adds form types to the ambient `Xrm.Ext.Forms.<table>.<kind>.<FormName>` namespace. The template type-checks them with `@types/xrm@9.0.97` and `skipLibCheck: false`. Look at the generated namespace for your form before casting the form context. The cast belongs at the handler boundary where the script is registered for a known form. The test TypeScript configuration skips declaration checking because xrm-mock 3.6.2 declares older Client API signatures. The application and generated declarations also pass a separate full declaration check.

### Capture metadata from a development environment

Sign in to the development tenant using Azure CLI. Create a local scratch directory, then capture a new snapshot. Replace the sample URL and use either `--entities` with logical names or `--solution` with the solution's unique name.

```sh
az login --allow-no-subscriptions
node -e "require('node:fs').mkdirSync('.local', { recursive: true })"
npm run generate:types:live -- --url https://example.crm.dynamics.com --auth azure-cli --entities account --out .local/generated --snapshot-out .local/forms.snapshot.json
```

Use a fresh filename for each export. Review the snapshot before committing because it can include your environment URL and form metadata. Once reviewed, replace `config/forms.snapshot.json`. The generator binds its output manifest to an environment and selector. If you're replacing the starter snapshot or changing either source value, remove the old tracked `types/generated/` directory with `git rm -r types/generated` before regenerating. For subsequent captures from the same source, generate over the existing directory. Update your handler casts and tests to match the generated form names, run `npm run format` and `npm run validate`, then stage the reviewed snapshot and declarations.

The beta also supports `device-code` and `client-secret` authentication. See the [published source documentation](https://github.com/OliverFlint/XrmTypesGen/blob/bd78948a7c8d621d26ae633d8049b7d871fc05e7/README.md) for details.

## Continuous integration

GitHub Actions and Azure Pipelines run `npm ci` and `npm run validate`, then publish `dist/` as the `web-resources` artifact. Both pipelines check the committed snapshot offline and use zero Dataverse credentials. For Azure Repos, configure a Build Validation policy on `main` for pull requests. [Azure Repos pipeline triggers](https://learn.microsoft.com/en-us/azure/devops/pipelines/repos/azure-repos-git?view=azure-devops)

Deployment automation and Dataverse Dev Proxy integration are planned for V2.
