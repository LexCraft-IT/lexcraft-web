/** A module id in one form on every platform: forward slashes, no leading slash before a drive letter, lowercase drive. */
export function normalizeModuleId(id: string): string {
  return id
    .replace(/\\/g, '/')
    .replace(/^\/(?=[A-Za-z]:\/)/, '')
    .replace(/^[A-Za-z]:/, (drive) => drive.toLowerCase())
}

/** The chunk that holds `module` (a path from `root`, e.g. `src/pages/X.tsx`): Windows ids use `\` or `/C:/…`, POSIX ones `/…`. */
export function chunkHolding<T extends { moduleIds: readonly string[] }>(chunks: readonly T[], root: string, module: string): T | undefined {
  const id = normalizeModuleId(`${root}/${module}`)
  return chunks.find((chunk) => chunk.moduleIds.some((moduleId) => normalizeModuleId(moduleId) === id))
}
