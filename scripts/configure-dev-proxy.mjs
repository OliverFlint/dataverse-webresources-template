import { readFile, writeFile } from 'node:fs/promises';
import { readResources } from './build.mjs';

const settingsFile = new URL('../.local/dataverse-dev.json', import.meta.url);
const configFile = new URL('../.local/dataverse-dev.generated.json', import.meta.url);

try {
  const settings = JSON.parse(await readFile(settingsFile, 'utf8'));
  const { environment, startUrl, browser, profile } = settings;
  const resources = await readResources();
  const webResources = resources.map(({ name, output }) => ({ name, file: `../dist/${output}` }));
  await writeFile(
    configFile,
    JSON.stringify({ environment, startUrl, browser, profile, webResources }, null, 2) + '\n',
  );
} catch (error) {
  console.error(
    error.code === 'ENOENT' && error.path?.endsWith('dataverse-dev.json')
      ? 'Create .local/dataverse-dev.json using the local debugging setup in README.md.'
      : error.message,
  );
  process.exitCode = 1;
}
