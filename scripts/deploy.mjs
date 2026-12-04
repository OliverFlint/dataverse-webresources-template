import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { readResources } from './build.mjs';

const dist = new URL('../dist/', import.meta.url);
const guid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const usage =
  'npm run deploy -- --url <Dataverse URL> --solution <unique name> [--resource <Dataverse name>]... [--dry-run]';

function getAccessToken(origin) {
  const args = [
    'account',
    'get-access-token',
    '--resource',
    origin,
    '--query',
    'accessToken',
    '-o',
    'tsv',
  ];
  try {
    // Azure CLI on Windows can be installed as az.cmd. The origin is validated before this call.
    const windows = process.platform === 'win32';
    const token = execFileSync(
      windows ? 'cmd.exe' : 'az',
      windows ? ['/d', '/c', 'az', ...args] : args,
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 },
    ).trim();
    if (token) return token;
  } catch {
    // Keep Azure CLI output and credentials out of deployment logs.
  }
  throw new Error(
    'Could not obtain a Dataverse token. Run az login --allow-no-subscriptions in the development tenant.',
  );
}

function dataverseClient(origin, token) {
  return async (path, { method = 'GET', body, headers } = {}) => {
    const response = await fetch(`${origin}/api/data/v9.2/${path}`, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(120_000),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'OData-Version': '4.0',
        'OData-MaxVersion': '4.0',
        ...headers,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => undefined);
      throw new Error(
        `${method} ${path} failed (HTTP ${response.status}): ${detail?.error?.message ?? response.statusText}`,
      );
    }
    return response.status === 204 ? undefined : response.json();
  };
}

function query(path, select, filter) {
  return `${path}?${new URLSearchParams({ $select: select, $filter: filter, $top: '2' })}`;
}

async function findResource(request, name, dataverseType) {
  const select = 'webresourceid,webresourcetype,ismanaged,content';
  const filter = `name eq '${name}'`;
  const [drafts, published] = await Promise.all([
    request(
      query('webresourceset/Microsoft.Dynamics.CRM.RetrieveUnpublishedMultiple()', select, filter),
    ),
    request(query('webresourceset', select, filter)),
  ]);
  const matches = new Map(
    [...published.value, ...drafts.value].map((row) => [row.webresourceid, row]),
  );
  const [existing] = matches.values();
  if (matches.size > 1) throw new Error(`Multiple web resources match ${name}.`);
  if (existing && (existing.ismanaged !== false || existing.webresourcetype !== dataverseType)) {
    throw new Error(
      `${name} must be an unmanaged web resource of Dataverse type ${dataverseType}.`,
    );
  }
  return { existing, publishedContent: published.value[0]?.content };
}

async function deploy() {
  const { values } = parseArgs({
    options: {
      url: { type: 'string' },
      solution: { type: 'string' },
      resource: { type: 'string', multiple: true },
      'dry-run': { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (
    !/^https:\/\/[a-z0-9.-]+\/?$/i.test(values.url ?? '') ||
    !/^[a-z][a-z0-9_]*$/i.test(values.solution ?? '')
  ) {
    throw new Error(usage);
  }
  const { origin } = new URL(values.url);
  const solution = values.solution;
  const resources = await readResources();
  const requested = new Set(values.resource);
  const selected = requested.size ? resources.filter(({ name }) => requested.has(name)) : resources;
  if (requested.size && selected.length !== requested.size) {
    const known = new Set(resources.map(({ name }) => name));
    const unknown = [...requested].filter((name) => !known.has(name));
    throw new Error(
      `Unknown web resource name(s): ${unknown.join(', ')}. Check config/webresources.json or dist/webresources.json.`,
    );
  }
  const manifest = await readFile(new URL('webresources.json', dist), 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    throw new Error('Build output is missing. Run npm run build first.');
  });
  if (!isDeepStrictEqual(JSON.parse(manifest), resources)) {
    throw new Error(
      'The build manifest differs from config/webresources.json. Run npm run build again.',
    );
  }
  const uploads = await Promise.all(
    selected.map(async ({ name, output, dataverseType }) => ({
      name,
      dataverseType,
      content: (await readFile(new URL(output, dist))).toString('base64'),
    })),
  );

  console.log(`Target ${origin}, solution ${solution}`);
  if (values['dry-run']) {
    for (const { name } of uploads) console.log(`Would upload ${name}`);
    return;
  }

  const request = dataverseClient(origin, getAccessToken(origin));
  const { value: solutions } = await request(
    `${query('solutions', 'ismanaged', `uniquename eq '${solution}'`)}&$expand=publisherid($select=customizationprefix)`,
  );
  const [target] = solutions;
  if (target?.ismanaged !== false || /^(default|activesolution)$/i.test(solution)) {
    throw new Error(`Choose an existing custom unmanaged solution. Received ${solution}.`);
  }
  if (
    !uploads.every(({ name }) => name.startsWith(`${target.publisherid?.customizationprefix}_/`))
  ) {
    throw new Error('The solution publisher prefix differs from config/webresources.json.');
  }

  const plan = await Promise.all(
    uploads.map(async (upload) => ({
      ...upload,
      ...(await findResource(request, upload.name, upload.dataverseType)),
    })),
  );
  const headers = { 'MSCRM.SolutionUniqueName': solution };
  const ids = [];
  for (const { name, content, dataverseType, existing, publishedContent } of plan) {
    if (existing) {
      if (existing.content !== content) {
        await request(`webresourceset(${existing.webresourceid})`, {
          method: 'PATCH',
          body: { content },
          headers: { ...headers, 'If-Match': '*' },
        });
        ids.push(existing.webresourceid);
        console.log(`Updated ${name}`);
      } else if (publishedContent !== content) {
        ids.push(existing.webresourceid);
        console.log(`Already uploaded, pending publish: ${name}`);
      } else {
        console.log(`Unchanged ${name}`);
      }
    } else {
      const created = await request('webresourceset?$select=webresourceid', {
        method: 'POST',
        body: { name, displayname: name, content, webresourcetype: dataverseType },
        headers: { ...headers, Prefer: 'return=representation' },
      });
      ids.push(created.webresourceid);
      console.log(`Created ${name}`);
    }
  }
  if (ids.length === 0) return;
  const entries = ids.map((id) => {
    if (!guid.test(id)) throw new Error('Dataverse returned an invalid web resource ID.');
    return `<webresource>{${id}}</webresource>`;
  });
  await request('PublishXml', {
    method: 'POST',
    body: {
      ParameterXml: `<importexportxml><webresources>${entries.join('')}</webresources></importexportxml>`,
    },
  });
  console.log(`Published ${ids.length} web resources.`);
}

await deploy().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
