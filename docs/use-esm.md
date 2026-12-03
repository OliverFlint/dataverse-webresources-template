# Quickstart: Use ES modules

Use standard `import` and `export` in TypeScript source. The template bundles each script entry and its imports into a standalone browser script, then exposes its named handler exports in the configured Dataverse namespace.

## Share a helper

In the [build quickstart](build-web-resources.md), the handler recommends filling in Description on every load. To apply that behavior only when the field is blank, create `src/shared/text.ts` with a pure helper.

```ts
export function hasText(value: string | null | undefined): boolean {
  return Boolean(value?.trim());
}
```

Then update `src/forms/account/description.ts`.

```ts
import { hasText } from '../../shared/text';

export function onLoad(context: Xrm.Events.EventContext): void {
  const form = context.getFormContext() as Xrm.Ext.Forms.account.main.Account.Form;
  const description = form.getAttribute('description');
  description?.setRequiredLevel(hasText(description.getValue()) ? 'none' : 'recommended');
}
```

Run `npm run build`. The helper is bundled into `dist/js/forms/account/description.js` and needs no manifest entry. Dataverse still calls `Contoso.Forms.Account.Description.onLoad` with the starter configuration. Only export functions you want exposed from the entry module itself.

If two entries import the helper, each bundle gets its own copy. Keep shared helpers stateless when both libraries need consistent behavior.
