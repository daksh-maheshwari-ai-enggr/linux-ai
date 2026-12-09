#!/usr/bin/env node
import { input, password, select } from '@inquirer/prompts';
import { fileURLToPath } from 'node:url';
import { access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { delimiter, join } from 'node:path';
import { chat, credential, keyNames, save, settings, type Provider } from './provider.js';
import { planner } from './planner.js';

async function configure() {
  const profiles = await settings();
  const provider = await select<Provider>({ message: 'Provider', choices: ['groq', 'openrouter'], default: profiles.active });
  const model = (await input({ message: 'Model ID', default: profiles.models[provider] })).trim();
  if (!model) throw new Error('Model ID required.');
  const existing = await credential(provider);
  const entered = process.env[keyNames[provider]] ? '' : await password({
    message: existing ? 'API key (Enter to reuse saved key)' : 'API key', mask: '*'
  });
  const key = entered || existing;
  if (!key) throw new Error('API key required.');
  // A failed validation must leave the previously selected profile active.
  await chat(provider, model, key).invoke('Reply OK.');
  if (entered) await save(provider + '.key', entered);
  profiles.models[provider] = model;
  profiles.active = provider;
  await save('profiles.json', JSON.stringify(profiles, null, 2));
  console.log('Active provider:', provider, model);
}

async function available(tool: string) {
  for (const directory of (process.env.PATH ?? '').split(delimiter)) {
    try { await access(join(directory, tool), constants.X_OK); return true; }
    catch { /* Continue searching PATH. */ }
  }
  return false;
}

async function draft() {
  const { active, models } = await settings();
  if (!active || !models[active]) throw new Error('Run term-ai configure first.');
  const key = await credential(active);
  if (!key) throw new Error('Missing provider key. Run term-ai configure.');
  const model = chat(active, models[active], key);
  const tools: string[] = [];
  for (const tool of ['lsof', 'ss', 'docker']) if (await available(tool)) tools.push(tool);
  const graph = planner(async request => (await model.invoke([
    ['system', 'Return one editable Bash command, without Markdown or explanation. For an unspecified listener port use PORT. Available networking/container tools: ' + tools.join(', ')],
    ['human', request]
  ])).content);
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const request = Buffer.concat(chunks).toString().trim();
  if (!request) throw new Error('Request required.');
  console.log((await graph.invoke({ request })).command);
}

async function main() {
  switch (process.argv[2]) {
    case 'configure': return configure();
    case 'draft': return draft();
    case 'setup': {
      const path = fileURLToPath(new URL('../shell/term-ai.bash', import.meta.url));
      console.log("source '" + path.replaceAll("'", "'\\''") + "'");
      return;
    }
    default: console.log('Usage: term-ai configure | setup | draft');
  }
}

main().catch((error: Error & { status?: number }) => {
  // Provider errors may echo request details. Show the status without dumping the payload.
  const status = error.status;
  const local = /^(Run term-ai|Missing provider|Request required|API key required|Model ID required|Provider returned|Expected a text)/;
  console.error(status ? 'Provider request failed (HTTP ' + status + '). Check the model, key or rate limit.'
    : local.test(error.message) ? error.message : 'Request interrupted or unavailable. Check connectivity and configuration.');
  process.exitCode = 1;
});
