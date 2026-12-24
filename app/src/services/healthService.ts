import { legalFetch } from './legalFetch';

export type ServiceHealthState = 'online' | 'degraded' | 'offline' | 'checking';

export interface ServiceHealth {
  name: string;
  state: ServiceHealthState;
  latencyMs?: number;
  /** For a degraded service, the whole sentence the menu shows in place of its name and state. */
  detail?: string;
}

export interface HealthSnapshot {
  overall: ServiceHealthState;
  services: ServiceHealth[];
  checkedAt: string;
}

// The probes name what they ask by key; the reader sees what it gives them (an unknown key as it comes).
// `works` is the sentence said when it answers and another does not: only for the sources, not the database.
const SOURCES: Record<string, { label: string; works?: string }> = {
  normattiva: { label: 'Norme italiane', works: 'Le norme italiane funzionano.' },
  eurlex: { label: 'Atti UE', works: 'Gli atti UE funzionano.' },
  database: { label: 'I tuoi dati salvati' },
};

/**
 * What is missing and what still works, from a probe's services map. It names only what the probe asked: it never
 * says that the judgments work, because no probe asks their sources (and the Court of Justice's are read from CELLAR,
 * the same repository as the Union's acts).
 */
function missingSentence(services: Record<string, { status?: string }>): string | undefined {
  const entries = Object.entries(services).map(([key, value]) => ({ source: SOURCES[key.toLowerCase()] ?? { label: key }, ok: value.status === 'ok' }));
  const missing = entries.filter(({ ok }) => !ok).map(({ source }) => source.label);
  if (missing.length === 0) return undefined;
  const names = missing.map((label, index) => (index > 0 && label === 'Atti UE' ? 'atti UE' : label));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0];
  const works = entries.flatMap(({ source, ok }) => (ok && source.works ? [source.works] : []));
  return [`${list}: non rispondono in questo momento.`, ...works].join(' ');
}

async function probe(url: string, name: string, signal: AbortSignal): Promise<ServiceHealth> {
  const started = performance.now();
  try {
    const response = await legalFetch(url, { signal });
    const payload = await response.json().catch(() => ({})) as { status?: string; services?: Record<string, { status?: string; latency_ms?: number }> };
    const latencyMs = Math.round(performance.now() - started);
    // A 503 that still carries the services map is the API saying "I am up,
    // a source is not": degraded, not offline. Only a body without that map
    // is a dead service.
    if (payload.services) {
      const detail = missingSentence(payload.services);
      return { name, state: detail ? 'degraded' : 'online', latencyMs, detail };
    }
    if (!response.ok) return { name, state: 'offline', latencyMs, detail: `HTTP ${response.status}` };
    return { name, state: payload.status === 'ok' ? 'online' : 'degraded', latencyMs };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    return { name, state: 'offline', detail: 'Servizio non raggiungibile' };
  }
}

export async function getHealthSnapshot(signal: AbortSignal): Promise<HealthSnapshot> {
  const services = await Promise.all([
    probe('/api/health/detailed', 'Backend dati utente', signal),
    probe('/health/detailed', 'API normativa e fonti', signal),
  ]);
  const hasOffline = services.some(service => service.state === 'offline');
  const hasDegraded = services.some(service => service.state === 'degraded');
  return { overall: hasOffline ? 'offline' : hasDegraded ? 'degraded' : 'online', services, checkedAt: new Date().toISOString() };
}

/**
 * Whether Normattiva answers now, the one source a study card's anchors are checked against (the
 * server refuses the Union's acts and answers 503 when no reference could be checked). Read from the
 * Python probe, which the server caches for two minutes; anything but an «ok» for Normattiva is false.
 */
export async function cardSourcesAnswer(signal: AbortSignal): Promise<boolean> {
  try {
    const response = await legalFetch('/health/detailed', { signal });
    const payload = await response.json().catch(() => ({})) as { services?: Record<string, { status?: string }> };
    return payload.services?.normattiva?.status === 'ok';
  } catch (error) {
    // An abort is a `DOMException`, which is not an `Error` in every engine: read its name.
    if ((error as { name?: unknown } | null)?.name === 'AbortError') throw error;
    return false;
  }
}
