import { spawn } from 'node:child_process';
import { lstat, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, context } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
const manifestFile = new URL('../config/webresources.json', import.meta.url);
const namespaceSegment = /^[A-Za-z_$][\w$]*$/;
const reservedSegments = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype']);
const entryPath = /^src\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.ts$/;
const outputPath = /^js\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.js$/;

export async function readResources() {
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
  const { publisherPrefix, namespace, resources } = manifest;
  if (
    typeof publisherPrefix !== 'string' ||
    !/^[a-z][a-z0-9]*$/.test(publisherPrefix) ||
    typeof namespace !== 'string' ||
    !Array.isArray(resources) ||
    resources.length === 0
  ) {
    throw new Error(
      'Set a publisher prefix, a root namespace and at least one script in config/webresources.json.',
    );
  }

  const outputs = new Set();
  const namespaces = new Set();
  return resources.map((resource) => {
    const { entry, output, namespace: suffix, type } = resource;
    const globalPath = `${namespace}.${suffix}`;
    if (
      type !== 'script' ||
      typeof entry !== 'string' ||
      !entryPath.test(entry) ||
      typeof output !== 'string' ||
      !outputPath.test(output) ||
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
      outputs.has(output) ||
      [...namespaces].some(
        (used) =>
          used === globalPath ||
          used.startsWith(`${globalPath}.`) ||
          globalPath.startsWith(`${used}.`),
      )
    ) {
      throw new Error(`Duplicate output or overlapping namespace for ${entry}.`);
    }
    outputs.add(output);
    namespaces.add(globalPath);
    return { entry, output, namespace: globalPath, name: `${publisherPrefix}_/${output}` };
  });
}

export function bundleOptions(resource, production) {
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
    await Promise.all(options.map((option) => build(option)));
    await writeFile(resolve(dist, 'webresources.json'), JSON.stringify(resources, null, 2) + '\n');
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
