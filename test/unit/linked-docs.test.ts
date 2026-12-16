import { describe, expect, it } from 'vitest'
import type { DocBranch, DocIndexItem } from '../../shared/types/doc'
import {
  buildDocLink,
  extractDocId,
  linkedDocTitle,
  parseDocLink,
  resolveLinkedDoc
} from '../../shared/utils/linkedDocs'

const mainIndex: DocIndexItem[] = [
  { id: 'RF-170', titulo: 'Certificado 220', estado: 'APROBADA', tipo: 'rf', filename: 'RF-170-certificado-220.md' },
  { id: 'SPEC-485', titulo: 'SPEC-485: Filtros en la URL', estado: 'COMPLETADA', tipo: 'specs', filename: 'SPEC-485-filtros.md' }
]

const branches: DocBranch[] = [
  { name: 'main' },
  { name: 'docs/rf-178-prestaciones', prNumber: 1364 }
]

describe('parseDocLink', () => {
  it('reads a GitHub file URL, including branches with slashes', () => {
    expect(parseDocLink('https://github.com/Datak-SAS/datak/blob/docs/rf-178-x/docs/rf/RF-178-x.md'))
      .toEqual({ branch: 'docs/rf-178-x', tipo: 'rf', filename: 'RF-178-x.md' })
  })

  it('reads a PR URL, with or without scheme', () => {
    expect(parseDocLink('https://github.com/Datak-SAS/datak/pull/1364')).toEqual({ prNumber: 1364 })
    expect(parseDocLink('github.com/Datak-SAS/datak/pull/1352/files')).toEqual({ prNumber: 1352 })
  })

  it('reads a link to the Horizon viewer', () => {
    expect(parseDocLink('https://horizon.datak.co/docs?tipo=rf&doc=RF-160-hoteleria.md'))
      .toEqual({ tipo: 'rf', filename: 'RF-160-hoteleria.md', branch: 'main' })
  })

  it('returns null for anything else', () => {
    expect(parseDocLink('https://datak.atlassian.net/wiki/x/AwDlEw')).toBeNull()
    expect(parseDocLink('https://github.com/other/repo/pull/3')).toBeNull()
    expect(parseDocLink('')).toBeNull()
    expect(parseDocLink(null)).toBeNull()
  })
})

describe('extractDocId', () => {
  it('takes the leading identifier', () => {
    expect(extractDocId('RF-178: Prestaciones')).toBe('RF-178')
    expect(extractDocId('spec-12 algo')).toBe('SPEC-12')
    expect(extractDocId('Detector de BIN (RF-9)')).toBeNull()
  })
})

describe('buildDocLink / linkedDocTitle', () => {
  it('builds a link that parses back to the same document', () => {
    const url = buildDocLink('specs', 'SPEC-485-filtros.md', 'feat/x')
    expect(parseDocLink(url)).toEqual({ branch: 'feat/x', tipo: 'specs', filename: 'SPEC-485-filtros.md' })
  })

  it('does not repeat the ID when the title already carries it', () => {
    expect(linkedDocTitle(mainIndex[0]!)).toBe('RF-170: Certificado 220')
    expect(linkedDocTitle(mainIndex[1]!)).toBe('SPEC-485: Filtros en la URL')
  })
})

describe('resolveLinkedDoc', () => {
  it('resolves a PR link to the merged document by the ID in its title', () => {
    const resolved = resolveLinkedDoc(
      { title: 'RF-170: Certificado 220 y exógena', url: 'https://github.com/Datak-SAS/datak/pull/1337' },
      mainIndex,
      branches
    )
    expect(resolved.doc?.filename).toBe('RF-170-certificado-220.md')
    expect(resolved.viewer).toEqual({ tipo: 'rf', doc: 'RF-170-certificado-220.md' })
    expect(resolved.prNumber).toBeNull()
  })

  it('prefers the document on main once a branch link has merged', () => {
    const resolved = resolveLinkedDoc(
      { title: 'Filtros', url: buildDocLink('specs', 'SPEC-485-filtros.md', 'feat/gone') },
      mainIndex,
      branches
    )
    expect(resolved.doc?.id).toBe('SPEC-485')
    expect(resolved.viewer).toEqual({ tipo: 'specs', doc: 'SPEC-485-filtros.md' })
  })

  it('opens an unmerged document on the branch of its open PR', () => {
    const resolved = resolveLinkedDoc(
      { title: 'RF-178: Prestaciones', url: 'https://github.com/Datak-SAS/datak/pull/1364' },
      mainIndex,
      branches
    )
    expect(resolved.doc).toBeNull()
    expect(resolved.viewer).toEqual({ branch: 'docs/rf-178-prestaciones', id: 'RF-178' })
    expect(resolved.prNumber).toBe(1364)
  })

  it('keeps the branch of a file link whose document is not on main yet', () => {
    const resolved = resolveLinkedDoc(
      { title: 'RF-178: Prestaciones', url: buildDocLink('rf', 'RF-178-x.md', 'docs/rf-178-prestaciones') },
      mainIndex,
      branches
    )
    expect(resolved.viewer).toEqual({ branch: 'docs/rf-178-prestaciones', tipo: 'rf', doc: 'RF-178-x.md' })
    expect(resolved.prNumber).toBe(1364)
  })

  it('leaves external links and closed PRs without a viewer target', () => {
    expect(resolveLinkedDoc({ title: 'Guía', url: 'https://datak.atlassian.net/wiki/x/A' }, mainIndex, branches).viewer)
      .toBeNull()

    const closedPr = resolveLinkedDoc(
      { title: 'RF-999: Nada', url: 'https://github.com/Datak-SAS/datak/pull/7' },
      mainIndex,
      branches
    )
    expect(closedPr.viewer).toBeNull()
    expect(closedPr.prNumber).toBe(7)
  })
})
