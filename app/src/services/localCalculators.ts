/**
 * «Calcolatori per la tua IA» (lexcraft-core's spec 2026-12-21-app-calculators-design §2, §3): which of mcp-legal-it's
 * calculators the lawyer's own AI may use. The local server's routes, in the desktop app only; the AI applications'
 * channel does not have them. Writes carry `X-VisuaLex-Client: web` (the axios client's default).
 */
import { apiClient } from './api';

export interface Calculator {
  name: string;
  title: string;
  line: string;
  on: boolean;
  /** It makes a file in clear in the app's folder. */
  writesFile: boolean;
  /** It computes under a rule that no longer governs new cases. */
  superseded: boolean;
  /** The last day its tables cover, and the day they were last checked (`YYYY-MM-DD`). */
  until: string | null;
  updated: string | null;
  expired: boolean;
}

export interface CalculatorGroup {
  id: string;
  title: string;
  tools: Calculator[];
}

export interface CalculatorProfile {
  id: string;
  title: string;
  groups: string[];
}

export interface CalculatorsData {
  profiles: CalculatorProfile[];
  chosenProfiles: string[];
  groups: CalculatorGroup[];
  /** How many files the calculators left in their folder. */
  files: number;
}

/** What is chosen, or null in a build without calculators (an older app answers 404). */
export async function readCalculators(): Promise<CalculatorsData | null> {
  let body: Partial<CalculatorsData> & { available?: unknown };
  try {
    body = ((await apiClient.get('/local/calculators')).data ?? {}) as typeof body;
  } catch (error) {
    if ((error as { status?: unknown } | null)?.status === 404) return null;
    throw error;
  }
  if (body.available !== true || !Array.isArray(body.groups) || !Array.isArray(body.profiles)) return null;
  return { profiles: body.profiles, chosenProfiles: Array.isArray(body.chosenProfiles) ? body.chosenProfiles : [], groups: body.groups, files: Number(body.files) || 0 };
}

/** Keeps the choice: the groups on as a whole follow from the tools. */
export async function saveCalculators(data: Pick<CalculatorsData, 'groups' | 'chosenProfiles'>): Promise<void> {
  await apiClient.put('/local/calculators', {
    profiles: data.chosenProfiles,
    groups: data.groups.filter((group) => group.tools.every((tool) => tool.on)).map((group) => group.id),
    tools: data.groups.flatMap((group) => group.tools.filter((tool) => tool.on).map((tool) => tool.name)),
  });
}

/** The app shows the folder in the file manager. Asked twice in two seconds (429) it is already opening. */
export async function openCalculatorFiles(): Promise<void> {
  try {
    await apiClient.post('/local/calculators/files/open');
  } catch (error) {
    if ((error as { status?: unknown } | null)?.status !== 429) throw error;
  }
}

/** Deletes the files now: how many could not be. */
export async function deleteCalculatorFiles(): Promise<number> {
  const response = await apiClient.delete('/local/calculators/files');
  return Number((response.data as { left?: unknown } | null)?.left) || 0;
}
