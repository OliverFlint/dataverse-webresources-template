import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { readResources } from './build.mjs';

const settingsFile = new URL('../.local/dataverse-dev.json', import.meta.url);
const configFile = new URL('../.local/dataverse-dev.generated.json', import.meta.url);

async function loadSettings() {
  try {
    return JSON.parse(await readFile(settingsFile, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error(
      'Run npm run dev:proxy in an interactive terminal to create .local/dataverse-dev.json.',
    );
  }

  const prompt = createInterface({ input: stdin, output: stdout });
  const controller = new AbortController();
  prompt.once('close', () => controller.abort());
  prompt.once('SIGINT', () => prompt.close());
  const ask = async (label, parse, hint) => {
    for (;;) {
      const answer = (await prompt.question(label, { signal: controller.signal })).trim();
      const value = parse(answer);
      if (value !== undefined) return value;
      console.log(hint);
    }
  };

  console.log('Set up Dataverse Dev Proxy');
  try {
    const environment = await ask(
      'Dataverse environment URL: ',
      (answer) => {
        const url = URL.parse(answer);
        if (
          url?.protocol === 'https:' &&
          url.pathname === '/' &&
          !url.username &&
          !url.password &&
          !url.search &&
          !url.hash
        ) {
          return url.origin;
        }
      },
      'Enter an HTTPS environment origin, for example https://example.crm.dynamics.com.',
    );
    const startUrl = await ask(
      'Model-driven app URL (Enter to open the environment home): ',
      (answer) => {
        if (!answer) return environment;
        const url = URL.parse(answer);
        if (
          url?.protocol === 'https:' &&
          url.origin === environment &&
          !url.username &&
          !url.password
        ) {
          return url.href;
        }
      },
      'Enter a full app URL on the same Dataverse environment.',
    );
    const browser = await ask(
      'Browser (msedge or chrome) [msedge]: ',
      (answer) => {
        const choice = answer.toLowerCase() || 'msedge';
        if (choice === 'msedge' || choice === 'chrome') return choice;
      },
      'Enter msedge or chrome.',
    );
    const settings = { environment, startUrl, browser };
    await mkdir(new URL('./', settingsFile), { recursive: true });
    await writeFile(settingsFile, JSON.stringify(settings, null, 2) + '\n', { flag: 'wx' });
    console.log('Saved .local/dataverse-dev.json');
    return settings;
  } finally {
    prompt.close();
  }
}

try {
  const settings = await loadSettings();
  const { environment, startUrl, browser, profile } = settings;
  const resources = await readResources();
  const webResources = resources.map(({ name, output }) => ({ name, file: `../dist/${output}` }));
  await writeFile(
    configFile,
    JSON.stringify({ environment, startUrl, browser, profile, webResources }, null, 2) + '\n',
  );
} catch (error) {
  console.error(
    error.name === 'AbortError' ? 'Dataverse Dev Proxy setup cancelled.' : error.message,
  );
  process.exitCode = error.name === 'AbortError' ? 130 : 1;
}
