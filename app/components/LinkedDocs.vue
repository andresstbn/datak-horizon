<script setup lang="ts">
import type { DocIndexItem } from '~~/shared/types/doc'
import type { Requirement } from '~~/shared/types/requirement'
import { DEFAULT_DOC_BRANCH } from '~~/shared/utils/docs'
import { buildDocLink, linkedDocTitle, resolveLinkedDoc } from '~~/shared/utils/linkedDocs'

/**
 * Documents linked to an initiative. Each one is stored as a requirement (a
 * title, an optional note and a URL); its title and status are read from the
 * monorepo whenever the link resolves to an RF or SPEC.
 */
const props = defineProps<{
  initiativeId: string
}>()

const {
  requirements,
  isLoading,
  errorMessage,
  fetchRequirements,
  createRequirement,
  deleteRequirement
} = useRequirements(props.initiativeId)

const { indexes, mainIndex, branches, isCatalogLoading, loadingBranch, loadCatalog, loadBranch } = useLinkedDocs()

const MAX_PICKER_RESULTS = 40

const rows = computed(() =>
  requirements.value.map((req) => {
    const resolved = resolveLinkedDoc({ title: req.title, url: req.confluenceUrl }, mainIndex.value, branches.value)
    return {
      req,
      resolved,
      title: resolved.doc ? linkedDocTitle(resolved.doc) : req.title,
      viewerTo: resolved.viewer ? { path: '/docs', query: { ...resolved.viewer } } : null,
      external: externalLink(req)
    }
  })
)

function externalLink(req: Requirement): { url: string, label: string, icon: string } | null {
  const raw = req.confluenceUrl?.trim()
  if (!raw) return null

  const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`
  let host = ''
  try {
    host = new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return null
  }

  if (host === 'github.com') {
    const pr = url.match(/\/pull\/(\d+)/)
    return { url, label: pr ? `PR #${pr[1]}` : 'GitHub', icon: 'i-simple-icons-github' }
  }
  if (host.endsWith('atlassian.net')) {
    return { url, label: 'Confluence', icon: 'i-simple-icons-confluence' }
  }
  return { url, label: host, icon: 'i-lucide-external-link' }
}

const expandedNotes = ref<Set<string>>(new Set())

function toggleNote(id: string) {
  const next = new Set(expandedNotes.value)
  if (next.has(id)) {
    next.delete(id)
  } else {
    next.add(id)
  }
  expandedNotes.value = next
}

// --- Link a document ---------------------------------------------------------

const linkOpen = ref(false)
const isSubmitting = ref(false)
const pickerBranch = ref(DEFAULT_DOC_BRANCH)
const pickerSearch = ref('')
const pickedDoc = ref<DocIndexItem | null>(null)
const otherTitle = ref('')
const otherUrl = ref('')
const note = ref('')

const pickerItems = computed(() => indexes.value[pickerBranch.value] ?? [])

const pickerResults = computed(() => {
  const query = pickerSearch.value.trim().toLowerCase()
  const matches = query
    ? pickerItems.value.filter(item =>
        item.id.toLowerCase().includes(query) || item.titulo.toLowerCase().includes(query)
      )
    : pickerItems.value
  return matches.slice(0, MAX_PICKER_RESULTS)
})

const isPickerLoading = computed(() =>
  isCatalogLoading.value || loadingBranch.value === pickerBranch.value
)

const canSubmit = computed(() =>
  Boolean(pickedDoc.value) || Boolean(otherTitle.value.trim() && otherUrl.value.trim())
)

function openLinkPanel() {
  pickerBranch.value = DEFAULT_DOC_BRANCH
  pickerSearch.value = ''
  pickedDoc.value = null
  otherTitle.value = ''
  otherUrl.value = ''
  note.value = ''
  linkOpen.value = true
}

async function handleBranchChange(branch: string) {
  pickerBranch.value = branch
  pickedDoc.value = null
  await loadBranch(branch)
}

async function handleLink() {
  if (!canSubmit.value) return

  const doc = pickedDoc.value
  const title = doc ? linkedDocTitle(doc) : otherTitle.value.trim()
  const url = doc ? buildDocLink(doc.tipo, doc.filename, pickerBranch.value) : otherUrl.value.trim()

  isSubmitting.value = true
  try {
    const created = await createRequirement(title, note.value.trim(), 'must', null, url)
    if (created) linkOpen.value = false
  } finally {
    isSubmitting.value = false
  }
}

async function handleUnlink(req: Requirement) {
  if (confirm(`¿Quitar "${req.title}" de esta iniciativa?`)) {
    await deleteRequirement(req.id)
  }
}

onMounted(() => {
  fetchRequirements()
  loadCatalog()
})
</script>

<template lang="pug">
section.space-y-3
  .flex.items-center.justify-between.gap-4
    .flex.items-center.gap-2
      h2.text-sm.font-semibold.text-muted Documentos
      UBadge(v-if="requirements.length" color="neutral" variant="subtle" size="sm")
        | {{ requirements.length }}
    UButton(
      icon="i-lucide-plus"
      label="Enlazar documento"
      color="primary"
      size="sm"
      @click="openLinkPanel"
    )

  UAlert(
    v-if="errorMessage"
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="errorMessage"
  )

  .flex.items-center.gap-2.py-6.text-sm.text-muted(v-if="isLoading && requirements.length === 0")
    UIcon.size-4.animate-spin(name="i-lucide-loader-circle")
    span Cargando documentos…

  .rounded-xl.border.border-dashed.border-default.px-4.py-8.text-center(v-else-if="requirements.length === 0")
    p.text-sm.text-muted Esta iniciativa todavía no tiene un RF o una SPEC enlazados.

  ul.divide-y.divide-default.rounded-xl.border.border-default.bg-elevated(v-else)
    li.px-4.py-3(v-for="row in rows" :key="row.req.id")
      .flex.items-start.gap-3
        .min-w-0.flex-1
          NuxtLink.text-sm.font-semibold.text-highlighted(
            v-if="row.viewerTo"
            :to="row.viewerTo"
            class="hover:text-primary hover:underline"
          ) {{ row.title }}
          a.text-sm.font-semibold.text-highlighted(
            v-else-if="row.external"
            :href="row.external.url"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-primary hover:underline"
          ) {{ row.title }}
          p.text-sm.font-semibold.text-highlighted(v-else) {{ row.title }}

          .mt-1.flex.flex-wrap.items-center.gap-x-3.gap-y-1.text-xs.text-muted
            DocStatusBadge(v-if="row.resolved.doc" :status="row.resolved.doc.estado" size="sm")
            UBadge(
              v-else-if="row.viewerTo && row.resolved.prNumber"
              color="warning"
              variant="subtle"
              size="sm"
              :label="`En revisión en el PR #${row.resolved.prNumber}`"
            )
            a.inline-flex.items-center.gap-1(
              v-if="row.external"
              :href="row.external.url"
              target="_blank"
              rel="noopener noreferrer"
              class="hover:text-primary"
            )
              UIcon.size-3(:name="row.external.icon")
              span {{ row.external.label }}
            span Enlazado {{ formatRelativeTime(row.req.createdAt) }}

          template(v-if="row.req.description")
            p.mt-2.text-sm.text-muted.whitespace-pre-wrap(
              :class="expandedNotes.has(row.req.id) ? '' : 'line-clamp-2'"
            ) {{ row.req.description }}
            UButton.mt-1(
              v-if="row.req.description.length > 160"
              :label="expandedNotes.has(row.req.id) ? 'Ver menos' : 'Ver más'"
              variant="link"
              color="neutral"
              size="xs"
              class="px-0"
              @click="toggleNote(row.req.id)"
            )

        UTooltip(text="Quitar de la iniciativa")
          UButton(
            icon="i-lucide-x"
            size="xs"
            variant="ghost"
            color="neutral"
            aria-label="Quitar de la iniciativa"
            @click="handleUnlink(row.req)"
          )

  USlideover(v-model:open="linkOpen" title="Enlazar documento")
    template(#body)
      form.space-y-5(@submit.prevent="handleLink")
        .space-y-2
          p.text-sm.font-medium RF o SPEC del repositorio
          USelectMenu(
            :model-value="pickerBranch"
            :items="branches"
            label-key="name"
            value-key="name"
            icon="i-lucide-git-branch"
            size="sm"
            class="w-full"
            :search-input="{ placeholder: 'Buscar rama...' }"
            @update:model-value="handleBranchChange"
          )
            template(#item-trailing="{ item }")
              UBadge(v-if="item.prNumber" color="primary" variant="subtle" size="sm")
                | {{ `#${item.prNumber}` }}
          UInput(
            v-model="pickerSearch"
            placeholder="Buscar por ID o título..."
            icon="i-lucide-search"
            size="sm"
            class="w-full"
          )

          .flex.items-center.gap-2.py-4.text-sm.text-muted(v-if="isPickerLoading")
            UIcon.size-4.animate-spin(name="i-lucide-loader-circle")
            span Cargando documentos…
          p.py-4.text-sm.text-muted(v-else-if="pickerResults.length === 0")
            | No hay documentos que coincidan en esta rama.
          .max-h-72.space-y-1.overflow-y-auto.rounded-lg.border.border-default.p-1(v-else)
            button.flex.w-full.items-center.gap-2.rounded-md.px-2.text-left.text-sm(
              v-for="item in pickerResults"
              :key="`${item.tipo}/${item.filename}`"
              type="button"
              class="py-1.5 hover:bg-accented"
              :class="pickedDoc === item ? 'bg-primary/10 text-highlighted' : ''"
              @click="pickedDoc = pickedDoc === item ? null : item"
            )
              DocTypeBadge(:tipo="item.tipo" size="xs")
              span.min-w-0.flex-1.truncate {{ linkedDocTitle(item) }}
              UIcon.size-4.shrink-0.text-primary(v-if="pickedDoc === item" name="i-lucide-check")

        .space-y-2(v-if="!pickedDoc")
          p.text-sm.font-medium O un enlace externo
          UInput(v-model="otherTitle" placeholder="Título" size="sm" class="w-full")
          UInput(v-model="otherUrl" placeholder="https://..." size="sm" class="w-full")

        UFormField(label="Nota (opcional)" name="note")
          UTextarea(
            v-model="note"
            placeholder="Qué falta, qué hay que validar..."
            :rows="3"
            class="w-full"
          )

        .flex.items-center.justify-end.gap-3
          UButton(
            label="Cancelar"
            color="neutral"
            variant="ghost"
            @click="linkOpen = false"
          )
          UButton(
            type="submit"
            label="Enlazar"
            color="primary"
            :loading="isSubmitting"
            :disabled="!canSubmit"
          )
</template>
