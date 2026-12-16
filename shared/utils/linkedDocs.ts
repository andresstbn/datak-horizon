import type { DocBranch, DocIndexItem, DocType } from '../types/doc'
import { DEFAULT_DOC_BRANCH } from './docs'

/**
 * Pure helpers that tie an initiative's linked document (stored as a title and
 * a URL) to the RF/SPEC it refers to in the monorepo. No Vue, no side effects.
 */

const DOCS_REPO_URL = 'https://github.com/Datak-SAS/datak'

/** What a stored URL says about the document it points to. */
export interface DocLinkRef {
  tipo?: DocType
  filename?: string
  branch?: string
  prNumber?: number
}

/** Query of the in-app viewer (`/docs`) that opens a linked document. */
export interface DocViewerQuery {
  branch?: string
  tipo?: DocType
  doc?: string
  /** Document ID, resolved by the viewer when the filename is unknown. */
  id?: string
}

export interface ResolvedLinkedDoc {
  /** RF/SPEC identifier taken from the title, e.g. `RF-178`. */
  docId: string | null
  /** The document as it stands on main, when it is already merged. */
  doc: DocIndexItem | null
  /** How to open it in the viewer; null when it can only be opened outside. */
  viewer: DocViewerQuery | null
  /** Open PR the document lives in while it is not on main. */
  prNumber: number | null
}

function toUrl(raw: string): URL | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  } catch {
    return null
  }
}

function isDocType(value: string | null | undefined): value is DocType {
  return value === 'rf' || value === 'specs'
}

/**
 * Reads a stored link. Understands GitHub file URLs, GitHub PR URLs and links
 * to the Horizon viewer itself; anything else (Confluence, etc.) returns null.
 */
export function parseDocLink(rawUrl?: string | null): DocLinkRef | null {
  const url = toUrl(rawUrl ?? '')
  if (!url) return null

  if (url.hostname === 'github.com' || url.hostname === 'www.github.com') {
    const path = decodeURIComponent(url.pathname)
    const file = path.match(/^\/Datak-SAS\/datak\/blob\/(.+)\/docs\/(rf|specs)\/([^/]+\.md)$/i)
    if (file) {
      return { branch: file[1]!, tipo: file[2]!.toLowerCase() as DocType, filename: file[3]! }
    }
    const pull = path.match(/^\/Datak-SAS\/datak\/pull\/(\d+)/i)
    if (pull) {
      return { prNumber: Number(pull[1]) }
    }
    return null
  }

  if (url.pathname === '/docs') {
    const tipo = url.searchParams.get('tipo')
    const filename = url.searchParams.get('doc')
    if (isDocType(tipo) && filename) {
      return { tipo, filename, branch: url.searchParams.get('branch') ?? DEFAULT_DOC_BRANCH }
    }
  }

  return null
}

/** Extracts a leading `RF-123` / `SPEC-123` identifier from a title. */
export function extractDocId(title?: string | null): string | null {
  const match = (title ?? '').match(/^\s*((?:RF|SPEC)-\d+)/i)
  return match ? match[1]!.toUpperCase() : null
}

/** Canonical URL stored when a document is linked from the picker. */
export function buildDocLink(tipo: DocType, filename: string, branch: string): string {
  return `${DOCS_REPO_URL}/blob/${branch}/docs/${tipo}/${filename}`
}

/** Title stored for a linked document: its ID followed by its title, once. */
export function linkedDocTitle(doc: Pick<DocIndexItem, 'id' | 'titulo'>): string {
  const titulo = doc.titulo.trim()
  if (!doc.id || titulo.toUpperCase().startsWith(doc.id.toUpperCase())) return titulo
  return `${doc.id}: ${titulo}`
}

/**
 * Finds the RF/SPEC behind a stored link. A document already on main wins
 * (matched by filename, then by ID), so links to a PR keep working after the
 * PR merges; otherwise it is looked for on the open branch the link names.
 */
export function resolveLinkedDoc(
  link: { title?: string | null, url?: string | null },
  mainIndex: DocIndexItem[],
  branches: DocBranch[]
): ResolvedLinkedDoc {
  const ref = parseDocLink(link.url)
  const docId = extractDocId(link.title)

  const onMain
    = (ref?.filename
      ? mainIndex.find(item => item.tipo === ref.tipo && item.filename === ref.filename)
      : undefined)
    ?? (docId ? mainIndex.find(item => item.id.toUpperCase() === docId) : undefined)

  if (onMain) {
    return {
      docId: docId ?? onMain.id,
      doc: onMain,
      viewer: { tipo: onMain.tipo, doc: onMain.filename },
      prNumber: null
    }
  }

  const branch = branches.find(b =>
    b.name !== DEFAULT_DOC_BRANCH
    && (b.name === ref?.branch || (ref?.prNumber !== undefined && b.prNumber === ref.prNumber))
  )
  const prNumber = branch?.prNumber ?? ref?.prNumber ?? null

  if (ref?.tipo && ref.filename) {
    const named = ref.branch && ref.branch !== DEFAULT_DOC_BRANCH ? ref.branch : undefined
    return {
      docId,
      doc: null,
      viewer: { ...(branch || named ? { branch: branch?.name ?? named } : {}), tipo: ref.tipo, doc: ref.filename },
      prNumber
    }
  }

  if (branch && docId) {
    return { docId, doc: null, viewer: { branch: branch.name, id: docId }, prNumber }
  }

  return { docId, doc: null, viewer: null, prNumber }
}
