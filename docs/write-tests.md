# Quickstart: Write tests

Vitest runs the template's tests locally. Use xrm-mock to supply form context and attributes, then call the handler the same way Dataverse does. Tests can run without Dataverse credentials.

## Test a form event

Create `tests/account-phone.test.ts` with this test for the starter Account Main form.

```ts
import { afterEach, beforeEach, expect, it } from 'vitest';
import { XrmMockGenerator } from 'xrm-mock';
import { onLoad } from '../src/forms/account/main';

beforeEach(() => {
  XrmMockGenerator.initialise();
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'Xrm');
});

it('requires the main phone when the account has a name', () => {
  XrmMockGenerator.Attribute.createString('name', 'Tailspin Toys');
  const phone = XrmMockGenerator.Attribute.createString('telephone1', '');

  onLoad(XrmMockGenerator.getEventContext());

  expect(phone.getRequiredLevel()).toBe('required');
});
```

Run just that file with `npm test -- tests/account-phone.test.ts`, or run `npm run test:watch` while editing. The [starter handler tests](../tests/handlers.test.ts) also cover absent fields, an On Change event, Quick Create, and a classic command.

## Test commands and shared code

- Pass `XrmMockGenerator.getFormContext()` to a classic command that receives `PrimaryControl`. Stub global APIs such as `Xrm.Navigation.openAlertDialog` with `vi.stubGlobal` and call `vi.unstubAllGlobals()` in `afterEach`.
- For an async example, see the saved Account name cases in [the handler tests](../tests/handlers.test.ts). They await the command and stub `Xrm.WebApi.retrieveRecord` to resolve or reject. The unsaved-record case verifies the command can skip the API call.
- Import pure helpers directly and test their inputs and outputs without initializing xrm-mock.
- Use [the bundle tests](../tests/bundles.test.mjs) for behavior at the browser boundary, such as whether a library exposes its handler under the configured namespace.

Run `npm run validate` before committing. It also type-checks the test code and builds the web resources.
