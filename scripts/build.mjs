import { spawn } from 'node:child_process';
import { lstat, mkdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, context } from 'esbuild';
import { minify as minifyHtml } from 'html-minifier-terser';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
const manifestFile = new URL('../config/webresources.json', import.meta.url);
const namespaceSegment = /^[A-Za-z_$][\w$]*$/;
const reservedSegments = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype']);
const entryPath = /^src\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.ts$/;
const outputPath = /^js\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.js$/;
const assetPath = /^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.[a-z]+$/;
const assetTypes = new Map([
  [
    'html',
    new Map([
      ['.htm', 1],
      ['.html', 1],
    ]),
  ],
  ['css', new Map([['.css', 2]])],
  [
    'image',
    new Map([
      ['.png', 5],
      ['.jpg', 6],
      ['.jpeg', 6],
      ['.gif', 7],
      ['.ico', 10],
      ['.svg', 11],
    ]),
  ],
]);

export async function readResources() {
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
  const { publisherPrefix, namespace, resources } = manifest;
  if (
    typeof publisherPrefix !== 'string' ||
    !/^[a-z][a-z0-9]*$/.test(publisherPrefix) ||
    !Array.isArray(resources) ||
    resources.length === 0
  ) {
    throw new Error(
      'Set a publisher prefix and at least one resource in config/webresources.json.',
    );
  }

  const outputs = new Set();
  const namespaces = new Set();
  return resources.map((resource) => {
    const { entry, output, namespace: suffix, type, minify } = resource;
    if (
      minify !== undefined &&
      ((type !== 'html' && type !== 'css') || typeof minify !== 'boolean')
    ) {
      throw new Error(
        `The minify option for ${entry} must be a boolean and is only supported for HTML and CSS.`,
      );
    }
    if (typeof output !== 'string' || outputs.has(output)) {
      throw new Error(`Invalid or duplicate output for ${entry}.`);
    }
    outputs.add(output);
    const name = `${publisherPrefix}_/${output}`;
    if (type !== 'script') {
      const extensions = assetTypes.get(type);
      const dataverseType = extensions?.get(extname(output));
      if (
        !dataverseType ||
        !assetPath.test(output) ||
        typeof entry !== 'string' ||
        !entry.startsWith('src/') ||
        !assetPath.test(entry) ||
        extensions.get(extname(entry)) !== dataverseType ||
        suffix !== undefined
      ) {
        throw new Error(
          `Invalid static resource in config/webresources.json: ${JSON.stringify(resource)}`,
        );
      }
      return { entry, output, name, type, dataverseType, ...(minify === true && { minify }) };
    }

    const globalPath = `${namespace}.${suffix}`;
    if (
      typeof entry !== 'string' ||
      !entryPath.test(entry) ||
      !outputPath.test(output) ||
      typeof namespace !== 'string' ||
      typeof suffix !== 'string' ||
      globalPath
        .split('.')
        .some((part) => !namespaceSegment.test(part) || reservedSegments.has(part))
    ) {
      throw new Error(
        `Invalid script resource in config/webresources.json: ${JSON.stringify(resource)}`,
      );
    }
    if (
      [...namespaces].some(
        (used) =>
          used === globalPath ||
          used.startsWith(`${globalPath}.`) ||
          globalPath.startsWith(`${used}.`),
      )
    ) {
      throw new Error(`Overlapping namespace for ${entry}.`);
    }
    namespaces.add(globalPath);
    return { entry, output, namespace: globalPath, name, type, dataverseType: 3 };
  });
}

export function bundleOptions(resource, production) {
  if (resource.type !== 'script') {
    const minify = production && resource.minify === true;
    const extension = extname(resource.entry);
    return {
      absWorkingDir: root,
      entryPoints: [resource.entry],
      outfile: resolve(dist, resource.output),
      loader: { [extension]: minify && resource.type === 'css' ? 'css' : 'copy' },
      minify,
      plugins:
        minify && resource.type === 'html'
          ? [
              {
                name: 'minify-html',
                setup(builder) {
                  builder.onLoad({ filter: /\.html?$/ }, async ({ path }) => ({
                    contents: await minifyHtml(await readFile(path, 'utf8'), {
                      collapseWhitespace: true,
                      conservativeCollapse: true,
                    }),
                    loader: 'copy',
                  }));
                },
              },
            ]
          : [],
      logLevel: 'info',
    };
  }
  return {
    absWorkingDir: root,
    stdin: {
      contents: `import * as handlers from ${JSON.stringify(`./${resource.entry}`)};
import { exposeHandlers } from './scripts/expose-handlers.mjs';
exposeHandlers(${JSON.stringify(resource.namespace)}, ${JSON.stringify(resource.name)}, handlers);`,
      sourcefile: `register/${resource.output}`,
      resolveDir: root,
    },
    outfile: resolve(dist, resource.output),
    bundle: true,
    splitting: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    minify: production,
    sourcemap: production ? false : 'inline',
    logLevel: 'info',
  };
}

async function run(mode) {
  if (mode !== undefined && mode !== '--watch' && mode !== '--debug') {
    throw new Error(`Unknown build option: ${mode}`);
  }

  const resources = await readResources();
  const options = resources.map((resource) => bundleOptions(resource, mode === undefined));
  const previous = await lstat(dist).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  });
  if (previous?.isSymbolicLink() || (previous && !previous.isDirectory())) {
    throw new Error('Expected dist to be a regular directory.');
  }
  if (previous && (await realpath(dist)) !== resolve(await realpath(root), 'dist')) {
    throw new Error('Build output must resolve to dist inside the project.');
  }
  await rm(dist, { recursive: true, force: true });

  if (mode !== '--watch') {
    await Promise.all(options.map((option) => build({ ...option, logLevel: 'warning' })));
    const manifest = 'webresources.json';
    await writeFile(resolve(dist, manifest), JSON.stringify(resources, null, 2) + '\n');
    const outputs = [...resources.map(({ output }) => output), manifest];
    const sizes = await Promise.all(
      outputs.map(async (output) => (await stat(resolve(dist, output))).size),
    );
    const width = Math.max(...outputs.map((output) => output.length));
    const bytes = sizes.map((size) => String(size));
    const sizeWidth = Math.max(...bytes.map((size) => size.length));

    console.log(`\nBuilt ${resources.length} web resources in dist/\n`);
    for (const [index, output] of outputs.entries()) {
      console.log(`  ${output.padEnd(width)}  ${bytes[index].padStart(sizeWidth)} B`);
    }
    return;
  }

  await mkdir(dist, { recursive: true });
  await writeFile(resolve(dist, 'webresources.json'), JSON.stringify(resources, null, 2) + '\n');
  const watchers = [];
  try {
    for (const option of options) watchers.push(await context(option));
    await Promise.all(watchers.map((watcher) => watcher.watch()));
  } catch (error) {
    await Promise.all(watchers.map((watcher) => watcher.dispose()));
    throw error;
  }

  const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
  const checker = spawn(process.execPath, [tsc, '--watch', '--preserveWatchOutput'], {
    cwd: root,
    stdio: 'inherit',
  });
  const stop = async (exitCode) => {
    checker.kill();
    await Promise.all(watchers.map((watcher) => watcher.dispose()));
    process.exitCode = exitCode;
  };
  checker.once('error', (error) => {
    console.error(error.message);
    void stop(1);
  });
  process.once('SIGINT', () => void stop(130));
  process.once('SIGTERM', () => void stop(143));
  console.log('Watching TypeScript sources. Restart after changing config/webresources.json.');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await run(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
