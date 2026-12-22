import type { CalculatorsData } from '../../services/localCalculators';

const ALL = 'tutti';

const withOn = (data: CalculatorsData, isOn: (group: string, tool: { name: string; on: boolean }) => boolean, chosenProfiles: string[]): CalculatorsData => ({
  ...data,
  chosenProfiles,
  groups: data.groups.map((group) => ({ ...group, tools: group.tools.map((tool) => ({ ...tool, on: isOn(group.id, tool) })) })),
});

/**
 * A profile pressed: added to the chosen ones, or taken out. The groups on become the union of theirs. «Tutti» stands
 * alone, and is what is left when the last one goes (G-837: everything is on at the start).
 */
export function pressProfile(data: CalculatorsData, id: string): CalculatorsData {
  const others = data.chosenProfiles.filter((chosen) => chosen !== ALL && chosen !== id);
  const chosen = id === ALL ? [ALL] : data.chosenProfiles.includes(id) ? others : [...others, id];
  const profiles = chosen.length > 0 ? chosen : [ALL];
  const groups = new Set(data.profiles.filter((profile) => profiles.includes(profile.id)).flatMap((profile) => profile.groups));
  return withOn(data, (group) => groups.has(group), profiles);
}

/** A group or a single tool changed by hand: no profile describes the choice any more, but «Tutti» when all are on. */
function byHand(data: CalculatorsData): CalculatorsData {
  return { ...data, chosenProfiles: data.groups.every((group) => group.tools.every((tool) => tool.on)) ? [ALL] : [] };
}

export const setGroup = (data: CalculatorsData, id: string, on: boolean): CalculatorsData =>
  byHand(withOn(data, (group, tool) => (group === id ? on : tool.on), []));

export const setTool = (data: CalculatorsData, name: string, on: boolean): CalculatorsData =>
  byHand(withOn(data, (_group, tool) => (tool.name === name ? on : tool.on), []));
