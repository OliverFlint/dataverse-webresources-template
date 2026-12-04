import { createContext, runInContext } from 'node:vm';
import { build } from 'esbuild';
import { beforeAll, describe, expect, it } from 'vitest';
import { bundleOptions, readResources } from '../scripts/build.mjs';

let bundles;
beforeAll(async () => {
  const resources = await readResources();
  bundles = await Promise.all(
    resources
      .filter(({ type }) => type === 'script')
      .map(async (resource) => {
        const result = await build({
          ...bundleOptions(resource, true),
          write: false,
          logLevel: 'silent',
        });
        return result.outputFiles[0].text;
      }),
  );
});

describe('browser bundles', () => {
  it('loads in either order without module loaders and preserves an existing sibling', () => {
    for (const order of [bundles, [...bundles].reverse()]) {
      const account = { Existing: { flag: true } };
      const sandbox = createContext({ Contoso: { Forms: { Account: account } } });
      for (const script of order) runInContext(script, sandbox);

      expect(account.Existing.flag).toBe(true);
      expect(typeof account.Main.onLoad).toBe('function');
      expect(typeof account.Main.onNameChange).toBe('function');
      expect(typeof account.QuickCreate.onLoad).toBe('function');
      expect(typeof sandbox.Contoso.Commands.Account.showAccountName).toBe('function');
      expect(typeof sandbox.Contoso.Commands.Account.showSavedAccountName).toBe('function');
      expect(Object.keys(sandbox)).toEqual(['Contoso']);

      const handler = account.Main.onLoad;
      for (const script of order) runInContext(script, sandbox);
      expect(account.Main.onLoad).toBe(handler);
    }
  });

  it('rejects an existing handler namespace or an inherited namespace without replacing it', () => {
    const Main = {};
    const Forms = { Account: { Main } };
    expect(() => runInContext(bundles[0], createContext({ Contoso: { Forms } }))).toThrow(
      /already in use/,
    );
    expect(Forms.Account.Main).toBe(Main);

    const inherited = Object.create({ Forms });
    expect(() => runInContext(bundles[0], createContext({ Contoso: inherited }))).toThrow(
      /already in use/,
    );
    expect(Object.hasOwn(inherited, 'Forms')).toBe(false);
  });

  it('emits inline source maps for debug builds only', async () => {
    const [resource] = await readResources();
    const debug = await build({
      ...bundleOptions(resource, false),
      write: false,
      logLevel: 'silent',
    });
    expect(debug.outputFiles[0].text).toContain('sourceMappingURL=data:');
    expect(bundles[0]).not.toContain('sourceMappingURL');
  });
});
