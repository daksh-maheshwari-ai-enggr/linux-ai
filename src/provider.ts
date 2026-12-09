import { ChatGroq } from '@langchain/groq';
import { ChatOpenAI } from '@langchain/openai';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export type Provider = 'groq' | 'openrouter';
export interface Settings {
  active?: Provider;
  models: Partial<Record<Provider, string>>;
}

export const keyNames = { groq: 'GROQ_API_KEY', openrouter: 'OPENROUTER_API_KEY' };
const directory = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'term-ai');

async function readOptional(name: string) {
  try {
    return await readFile(join(directory, name), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

export async function settings(): Promise<Settings> {
  return JSON.parse(await readOptional('profiles.json') ?? '{"models":{}}');
}

export async function credential(provider: Provider) {
  return process.env[keyNames[provider]] || await readOptional(provider + '.key');
}

// Rename makes a completed write visible in one step, even if the CLI is interrupted.
export async function save(name: string, value: string) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = join(directory, randomUUID());
  await writeFile(temporary, value, { mode: 0o600, flag: 'wx' });
  await rename(temporary, join(directory, name));
}

export function chat(provider: Provider, model: string, apiKey: string) {
  const options = { model, apiKey, maxRetries: 0, timeout: 30000 };
  if (provider === 'groq') return new ChatGroq(options);
  return new ChatOpenAI({ ...options, configuration: { baseURL: 'https://openrouter.ai/api/v1' } });
}
