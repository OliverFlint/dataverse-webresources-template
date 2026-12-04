# Usage guide

This template builds JavaScript libraries, HTML pages, stylesheets, and images for Dataverse model-driven apps. You can build and test the starter locally with Node.js 22 LTS (22.13 or later) and npm.

```sh
npm ci
npm run validate
```

Validation checks the generated types, runs lint and tests, and builds the production files in `dist/`. You can do this and follow all three quickstarts with the included synthetic Account snapshot.

## Quickstarts

- [Build web resources](build-web-resources.md) by adding a form library or a static asset to the manifest.
- [Use ES modules](use-esm.md) to share TypeScript code between libraries.
- [Write tests](write-tests.md) for form handlers with Vitest and xrm-mock.

## Work with your Dataverse app

To try the starter in a development environment, begin with [configuring and building the resources](#configure-and-build-web-resources). To adapt it for your own forms, first [capture metadata and generate declarations](#capture-metadata-from-a-development-environment).

Once the build is ready, [deploy to development](#deploy-web-resources-to-development), [register and publish your handlers](#register-the-example-handlers), and [debug changes locally](#debug-in-a-model-driven-app).

## Generate form declarations

The [synthetic Account snapshot](../config/forms.snapshot.json) covers Main and Quick Create forms, named tabs and sections, multiple controls bound to one column, all 17 column kinds recognized by this generator version, and specialized controls for a subgrid, quick view, web resource, and iframe. Both forms include a synthetic Contact Preferences Choices column (`new_contactpreferences`). Its named lookups return `MultiSelectOptionSetAttribute` and `MultiSelectOptionSetControl`, with a numeric union for the captured option values. The snapshot also illustrates constrained lookup targets, a typed subgrid entity name, and named controls inside a quick view. A live form needs its own metadata snapshot.

The generator adds named lookups to the base form declarations. Use `@types/xrm` for global APIs such as `Xrm.WebApi` and `Xrm.Navigation`, and for the rest of the Client API surface it declares. [Microsoft Client API object model](https://learn.microsoft.com/en-us/power-apps/developer/model-driven-apps/clientapi/understand-clientapi-object-model)

XrmTypesGen is pinned to [2.0.0-beta.7](https://www.npmjs.com/package/xrmtypesgen/v/2.0.0-beta.7). Its CLI uses the `generate` subcommand with flags. The JSON input is a versioned metadata snapshot. The web-resource manifest only supplies build settings.

```sh
npm run generate:types
npm run check:types
npm run generate:types:live -- --help
```

The first command replays [config/forms.snapshot.json](../config/forms.snapshot.json) and prunes stale generator-owned files. The second verifies the committed output and exits with code 3 for drift. Commit the snapshot, generated `.d.ts` files and `types/generated/.xrmtypesgen.json` together. Put handwritten declarations in `types/custom/`.

The beta emits declarations under `types/generated/Xrm/Forms/<table>/<kind>/` and adds form types to the ambient `Xrm.Ext.Forms.<table>.<kind>.<FormName>` namespace. The template type-checks them with `@types/xrm@9.0.97` and `skipLibCheck: false`. Look at the generated namespace for your form before casting the form context. The cast belongs at the handler boundary where the script is registered for a known form. The test TypeScript configuration skips declaration checking because xrm-mock 3.6.2 declares older Client API signatures. The application and generated declarations also pass a separate full declaration check.

### Capture metadata from a development environment

Sign in to the development tenant using Azure CLI. Create a local scratch directory, then capture a new snapshot. Replace the sample URL and use either `--entities` with logical names or `--solution` with the solution's unique name.

```sh
az login --allow-no-subscriptions
node -e "require('node:fs').mkdirSync('.local', { recursive: true })"
npm run generate:types:live -- --url https://example.crm.dynamics.com --auth azure-cli --entities account --out .local/generated --snapshot-out .local/forms.snapshot.json
```

Use a fresh filename for each export. Review the snapshot before committing because it can include your environment URL and form metadata. Once reviewed, replace `config/forms.snapshot.json`. The generator binds its output manifest to an environment and selector. If you're replacing the starter snapshot or changing either source value, remove the old tracked `types/generated/` directory with `git rm -r types/generated` before regenerating. For subsequent captures from the same source, generate over the existing directory. Update your handler casts and tests to match the generated form names, run `npm run format` and `npm run validate`, then stage the reviewed snapshot and declarations.

The beta also supports `device-code` and `client-secret` authentication. See the [published source documentation](https://www.npmjs.com/package/xrmtypesgen/v/2.0.0-beta.7) for details.

## Configure and build web resources

Set the solution publisher prefix and JavaScript namespace in [config/webresources.json](../config/webresources.json). Add your form and command handlers under `src/`, export them by name, and register their entry points in the manifest. Run `npm run build` after editing the configuration or scripts.

Each manifest entry maps a source file to its configured output path under `dist/`. The Dataverse name is the publisher prefix followed by `_/` and the output path. For scripts, the global name joins the root namespace and the entry's namespace. `dist/webresources.json` lists the resolved names and Dataverse resource types.

### Add HTML, CSS, and images

The starter includes an [Account help page](../src/pages/account.html), its [stylesheet](../src/pages/account.css), and a [PNG icon](../src/pages/logo.png). Open `dist/pages/account.html` after building to preview it locally. After deploying with the default prefix, use `new_/pages/account.html` if you want to add the help page to a model-driven form as a web resource.

Place your own files under `src/` and add an entry for each file to the manifest's `resources` array. The starter uses these entries.

```json
[
  {
    "type": "html",
    "entry": "src/pages/account.html",
    "output": "pages/account.html",
    "minify": true
  },
  {
    "type": "css",
    "entry": "src/pages/account.css",
    "output": "pages/account.css",
    "minify": true
  },
  { "type": "image", "entry": "src/pages/logo.png", "output": "pages/logo.png" }
]
```

The build copies these files as-is by default, and `npm run dev` watches them for changes. Use lowercase paths and supported extensions (`.htm` or `.html`, `.css`, `.png`, `.jpg` or `.jpeg`, `.gif`, `.ico`, and `.svg`). Only script entries use a namespace.

Set `"minify": true` on an HTML or CSS entry to minify it in `npm run build` and `npm run validate`. Debug and watch builds copy the original files. HTML minification collapses whitespace conservatively and leaves inline scripts and styles alone. Omit the option or set it to `false` for pages that need exact whitespace.

Write relative links against the **output** layout. With the paths above, the HTML can use `href="./account.css"` and `src="./logo.png"`. Use `../js/...` to reference a script under the template's `js/` output folder. Include every referenced local file in the manifest.

## Deploy web resources to development

Install Azure CLI, sign in to the development tenant, and use the unique name of a custom unmanaged solution. Its publisher prefix must match `config/webresources.json`.

```sh
az login --allow-no-subscriptions
npm run build
npm run deploy -- --url https://example.crm.dynamics.com --solution ExampleSolution --dry-run
npm run deploy -- --url https://example.crm.dynamics.com --solution ExampleSolution
```

The dry run checks the local manifest and files and lists the target and resource names without contacting Dataverse. The deploy command matches resources by name, creates missing resources with the configured Dataverse type, and updates existing resources only when their content differs. If the matching content is already uploaded but still unpublished, the command publishes it without uploading it again. Resources whose uploaded and published content both match are skipped.

Run one deployment at a time per environment. If a request fails, earlier uploads may already exist. Correct the error and rerun the command to finish uploading and publishing.

### Deploy selected resources

Pass `--resource` with the exact Dataverse resource name from `dist/webresources.json`. Repeat the flag to select multiple resources. Omit it to deploy every resource in the manifest.

```sh
npm run deploy -- --url https://example.crm.dynamics.com --solution ExampleSolution --resource new_/js/commands/account.js --dry-run
```

The dry run lists the selected resources. Remove `--dry-run` to deploy them. The command rejects unknown names before signing in. Include related HTML, CSS, and images together when their changes depend on one another.

You can also upload the files from `dist/` manually in Power Apps, using the names and types from `dist/webresources.json`.

## Register the example handlers

After deploying the JavaScript, add the libraries and register the handlers in the same solution. If you changed the starter prefix or namespace, use the values in `dist/webresources.json`.

For form events, enable **Pass execution context as first parameter**. For the classic Account main-form command, pass the **PrimaryControl** form context as the first argument. The command opens a dialog with the current account name.

| Dataverse web resource                  | Where to register                 | Function                                   |
| --------------------------------------- | --------------------------------- | ------------------------------------------ |
| `new_/js/forms/account/main.js`         | Account Main form OnLoad          | `Contoso.Forms.Account.Main.onLoad`        |
| `new_/js/forms/account/main.js`         | Account Main form `name` OnChange | `Contoso.Forms.Account.Main.onNameChange`  |
| `new_/js/forms/account/quick-create.js` | Account Quick Create form OnLoad  | `Contoso.Forms.Account.QuickCreate.onLoad` |
| `new_/js/commands/account.js`           | Classic Account main-form command | `Contoso.Commands.Account.showAccountName` |

The same command library exports `Contoso.Commands.Account.showSavedAccountName` as an async example you can register on a second classic command with `PrimaryControl`. It reads the saved Account Name using `Xrm.WebApi.retrieveRecord`. For an unsaved record or a failed request, it shows a message in a dialog. [Microsoft Client API reference](https://learn.microsoft.com/en-us/power-apps/developer/model-driven-apps/clientapi/reference/xrm-webapi/retrieverecord)

The main-form example uses the Name and Main Phone columns. The Quick Create example uses Name. Form and command modules use ordinary TypeScript exports. Shared modules are bundled into each consumer. Each script adds its own namespace, preserving existing siblings and rejecting an occupied leaf. Loading the same script twice leaves its handlers registered once.

Save and publish the form and command changes, then test them in the app. Export a managed solution with the web resources and registrations when you are ready to promote them downstream.

Microsoft documents [form execution context](https://learn.microsoft.com/en-us/power-apps/developer/model-driven-apps/clientapi/clientapi-execution-context) and [classic command parameters](https://learn.microsoft.com/en-us/power-apps/developer/model-driven-apps/pass-data-page-parameter-ribbon-actions).

## Debug in a model-driven app

Dataverse Dev Proxy launches a dedicated Edge or Chrome session on Windows. It serves matching web resource requests from `dist/` so you can test edits in your development app between deployments. Deploy and register the resources in your development app first so it requests the configured resource names. [Dataverse Dev Proxy](https://github.com/OliverFlint/dataverse-dev-proxy)

1. Run `npm run dev` in one terminal and wait for the first build. Run `npm run dev:proxy` in a second terminal.
2. On first run, enter your development environment URL (for example, `https://example.crm.dynamics.com`), your model-driven app URL, and your browser. Press Enter to open the environment home or to accept Edge as the default browser. The command saves your answers to `.local/dataverse-dev.json` and reuses them on later runs.
3. Sign in to the browser the proxy opens, then open the form or page you want to debug. Look for `[local]` in the proxy terminal. After editing a source file, wait for the rebuild and reload the form or page. The JavaScript debug bundles expose inline TypeScript source maps in browser DevTools.

The proxy command generates its mappings from `config/webresources.json`. Restart both commands after changing the manifest, or restart just the proxy after changing its local settings. Close the dedicated browser or press Ctrl+C to stop the proxy. The settings, generated config, and browser sign-in profile live under the ignored `.local/` directory.

## Continuous integration

GitHub Actions and Azure Pipelines run `npm ci` and `npm run validate`, then publish `dist/` as the `web-resources` artifact. Both pipelines check the committed snapshot offline and use zero Dataverse credentials. For Azure Repos, configure a Build Validation policy on `main` for pull requests. [Azure Repos pipeline triggers](https://learn.microsoft.com/en-us/azure/devops/pipelines/repos/azure-repos-git?view=azure-devops)

Use the manual workflows below to deploy to development. The local proxy runs on demand.

### Deploy from GitHub Actions or Azure Pipelines

Both examples run manually and build the selected ref with `npm run validate` before deploying. Use the same development environment URL and solution unique name as for a local deployment.

In Power Platform admin center, open the target environment and go to **Settings → Users + permissions → Application users**. Add the Microsoft Entra identity used by the workflow or pipeline. Assign it a Dataverse security role that can read the target solution and publisher, read, create, and update web resources, and publish customizations. Azure sign-in and Dataverse role assignment are both required. [Manage application users](https://learn.microsoft.com/en-us/power-platform/admin/manage-application-users)

#### GitHub Actions

1. Create a GitHub environment named `dataverse-dev` under **Settings → Environments**. Configure a federated credential on the Entra app registration for this repository and environment. [Configure GitHub OIDC with Azure](https://learn.microsoft.com/en-us/azure/developer/github/connect-from-azure-openid-connect)
2. Add these variables to the `dataverse-dev` environment.

   | Variable             | Value                                                               |
   | -------------------- | ------------------------------------------------------------------- |
   | `AZURE_CLIENT_ID`    | Entra application (client) ID                                       |
   | `AZURE_TENANT_ID`    | Entra directory (tenant) ID                                         |
   | `DATAVERSE_URL`      | Development environment URL, such as `https://org.crm.dynamics.com` |
   | `DATAVERSE_SOLUTION` | Custom unmanaged solution unique name, such as `ExampleSolution`    |

3. Once [the workflow](../.github/workflows/deploy-dev.yml) is on the default branch, open **Actions → Deploy Dataverse web resources → Run workflow** and select the ref to deploy.

#### Azure Pipelines

1. Under **Project settings → Service connections**, create an Azure Resource Manager service connection using workload identity federation. Name it `dataverse-dev-wif`, or update the `azureSubscription` input in the YAML to use your connection's name. [Configure a workload identity service connection](https://learn.microsoft.com/en-us/azure/devops/pipelines/release/configure-workload-identity)
2. Create a pipeline using [`azure-pipelines.deploy.yml`](../azure-pipelines.deploy.yml) as the existing YAML file. Authorize the pipeline to use the service connection.
3. Set `DATAVERSE_URL` to the development environment URL and `DATAVERSE_SOLUTION` to the custom unmanaged solution unique name in the pipeline's variables. Select **Run pipeline** and choose the branch to deploy. The deploy command runs inside `AzureCLI@2` so it can use the task's authenticated session.

If both CI platforms target the same environment, coordinate runs across them. GitHub's concurrency group only serializes deployments within the GitHub repository.

## Project layout

| Path                                                          | What goes there                                                        |
| ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [`src/`](../src/)                                             | TypeScript handlers, shared modules, and static files                  |
| [`config/webresources.json`](../config/webresources.json)     | Resource entries, solution publisher prefix, and JavaScript namespaces |
| [`config/forms.snapshot.json`](../config/forms.snapshot.json) | Reviewed form metadata used by the type generator                      |
| `types/generated/`                                            | Generator-owned declarations and manifest                              |
| `types/custom/`                                               | Handwritten declarations                                               |
| [`tests/`](../tests/)                                         | Offline handler and browser-bundle tests                               |
| `dist/`                                                       | Disposable build outputs and the resolved resource manifest            |

## Local commands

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
