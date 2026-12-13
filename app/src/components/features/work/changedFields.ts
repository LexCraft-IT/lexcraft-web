/**
 * What a form changed since it was opened: the fields of `now` that differ from `opened`. A form sends these and the
 * version read last, so a save tried again after a conflict writes what the lawyer typed and nothing else: the fields he
 * never touched keep what someone (or another window, the folder, an assistant) wrote in them meanwhile.
 */
export function changedFields<T extends object>(opened: T, now: T): Partial<T> {
  return Object.fromEntries((Object.keys(now) as (keyof T)[]).filter((key) => now[key] !== opened[key]).map((key) => [key, now[key]])) as Partial<T>;
}
