# Quickstart: Build web resources

Start with `npm ci` on Node.js 22 LTS. The starter snapshot already contains the Account Main form used by this example.

## Add a JavaScript library

1. Create `src/forms/account/description.ts` with a named form event handler.

   ```ts
   export function onLoad(context: Xrm.Events.EventContext): void {
     const form = context.getFormContext() as Xrm.Ext.Forms.account.main.Account.Form;
     form.getAttribute('description')?.setRequiredLevel('recommended');
   }
   ```

2. Add this object to the `resources` array in [`config/webresources.json`](../config/webresources.json). Leave the existing entries in place.

   ```json
   {
     "entry": "src/forms/account/description.ts",
     "output": "js/forms/account/description.js",
     "namespace": "Forms.Account.Description",
     "type": "script"
   }
   ```

3. Run `npm run build`. With the starter prefix and namespace, the file is `dist/js/forms/account/description.js`, its Dataverse name is `new_/js/forms/account/description.js`, and its handler is `Contoso.Forms.Account.Description.onLoad`. Check `dist/webresources.json` for the resolved mapping.
4. After deploying the resource, add it as a library on the Account Main form and register the handler on **On Load**. Enable **Pass execution context as first parameter**, then save and publish the form.

To verify the new handler is available to Dataverse, add an assertion for its global name in [`tests/bundles.test.mjs`](../tests/bundles.test.mjs). That suite loads all registered scripts in a browser-like sandbox. Run `npm run validate` before sharing your changes.

## Add static files

Use the [Account help page](../src/pages/account.html) as a starting point. Its HTML, CSS, and PNG each have their own manifest entry. Use the types `html`, `css`, or `image`, and omit the namespace. Write links relative to the output files. For example, `./account.css` resolves beside `pages/account.html`.

Set `"minify": true` on HTML or CSS entries to opt in to production minification. Run `npm run build:debug` for readable HTML and CSS and inline TypeScript source maps, or `npm run dev` to rebuild as you edit. Restart the watcher after editing the manifest.
