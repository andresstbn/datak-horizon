import { docService } from '~/services/docService'
import type { DocBranch, DocIndexItem } from '~~/shared/types/doc'
import { DEFAULT_DOC_BRANCH } from '~~/shared/utils/docs'

/**
 * Catalog of monorepo documents used to resolve and pick an initiative's linked
 * documents. Kept apart from `useDocs`, whose state follows the viewer filters.
 */
export function useLinkedDocs() {
  const { getIdToken } = useAuth()

  const indexes = useState<Record<string, DocIndexItem[]>>('linkedDocs:indexes', () => ({}))
  const branches = useState<DocBranch[]>('linkedDocs:branches', () => [])
  const isCatalogLoading = useState<boolean>('linkedDocs:loading', () => false)
  const loadingBranch = useState<string | null>('linkedDocs:loadingBranch', () => null)

  const mainIndex = computed(() => indexes.value[DEFAULT_DOC_BRANCH] ?? [])

  /** Loads the documents of a branch once; a failure leaves it empty. */
  async function loadBranch(branch: string): Promise<DocIndexItem[]> {
    const cached = indexes.value[branch]
    if (cached) return cached

    const token = await getIdToken()
    if (!token) return []

    loadingBranch.value = branch
    try {
      const items = await docService.list(token, branch)
      indexes.value = { ...indexes.value, [branch]: items }
      return items
    } catch (err: unknown) {
      console.error(`Error loading docs index for ${branch}:`, err)
      return []
    } finally {
      if (loadingBranch.value === branch) loadingBranch.value = null
    }
  }

  /** Loads main and the open branches. Linked documents render without it. */
  async function loadCatalog(): Promise<void> {
    if (isCatalogLoading.value || (indexes.value[DEFAULT_DOC_BRANCH] && branches.value.length > 0)) return

    const token = await getIdToken()
    if (!token) return

    isCatalogLoading.value = true
    try {
      const [, branchList] = await Promise.all([
        loadBranch(DEFAULT_DOC_BRANCH),
        docService.listBranches(token).catch((err: unknown) => {
          console.error('Error loading docs branches:', err)
          return [{ name: DEFAULT_DOC_BRANCH }] as DocBranch[]
        })
      ])
      branches.value = branchList
    } finally {
      isCatalogLoading.value = false
    }
  }

  return {
    indexes,
    mainIndex,
    branches,
    isCatalogLoading,
    loadingBranch,
    loadCatalog,
    loadBranch
  }
}
