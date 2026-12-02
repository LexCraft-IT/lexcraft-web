import { describe, expect, it } from 'vitest'
import { chunkHolding } from './routePreloadMatch'

const page = 'src/components/features/dossier/DossierPage.tsx'
const chunks = [
  { name: 'other', moduleIds: ['C:\\repo\\app\\src\\main.tsx', '/C:/repo/app/src/other.tsx', '/repo/app/src/other.tsx'] },
  { name: 'dossier', moduleIds: [] as string[] },
]

describe('chunkHolding', () => {
  it.each([
    ['POSIX', '/repo/app/src/components/features/dossier/DossierPage.tsx', '/repo/app'],
    ['Windows backslashes', 'C:\\repo\\app\\src\\components\\features\\dossier\\DossierPage.tsx', 'C:\\repo\\app'],
    ['Windows /C:/ form', '/C:/repo/app/src/components/features/dossier/DossierPage.tsx', 'C:\\repo\\app'],
    ['Windows mixed slashes, other drive case', 'c:/repo/app/src/components/features/dossier/DossierPage.tsx', 'C:\\repo\\app'],
  ])('finds the same chunk for a %s id', (_label, id, root) => {
    chunks[1].moduleIds = [id]
    expect(chunkHolding(chunks, root, page)?.name).toBe('dossier')
  })

  it('finds nothing for another module', () => {
    chunks[1].moduleIds = ['/repo/app/src/components/features/dossier/Other.tsx']
    expect(chunkHolding(chunks, '/repo/app', page)).toBeUndefined()
  })
})
