<script setup lang="ts">
import { statusBadge } from '~~/shared/utils/initiatives'
import { initiativeService } from '~/services/initiativeService'

definePageMeta({ pageTitle: 'Detalle de Iniciativa' })

const route = useRoute()
const id = route.params.id as string

const { isReady, isAuthenticated, isAuthorized, isAccessDenied, deniedEmail, getIdToken, logout } = useAuth()
const { initiative, isLoading, errorMessage, fetchInitiative } = useInitiative(id)
const toast = useToast()

const { data: preview } = await useAsyncData(
  `initiative-preview:${id}`,
  () => initiativeService.getPublicPreview(id).catch(() => null)
)

const previewTitle = computed(() => {
  const currentTitle = initiative.value?.title || preview.value?.title
  return currentTitle ? `${currentTitle} · Datak Horizon` : 'Iniciativa · Datak Horizon'
})

useSeoMeta({
  title: () => previewTitle.value,
  ogTitle: () => previewTitle.value,
  twitterTitle: () => previewTitle.value,
  ogSiteName: 'Datak Horizon',
  twitterCard: 'summary',
  description: () => undefined,
  ogDescription: () => undefined,
  twitterDescription: () => undefined
})

const { conversations, fetchConversations } = useConversations(id)

async function handleCopyLink() {
  try {
    const url = `${window.location.origin}/iniciativas/${id}`
    await navigator.clipboard.writeText(url)
    toast.add({
      title: 'Enlace copiado',
      description: 'El enlace de la iniciativa se copió al portapapeles.',
      icon: 'i-lucide-check'
    })
  } catch {
    toast.add({
      title: 'Error',
      description: 'No se pudo copiar el enlace al portapapeles.',
      color: 'error',
      icon: 'i-lucide-triangle-alert'
    })
  }
}

async function handleCopyContext() {
  const token = await getIdToken()
  if (!token) return

  try {
    const { markdown } = await initiativeService.getConsolidatedContext(token, id)
    await navigator.clipboard.writeText(markdown)
    toast.add({
      title: 'Contexto copiado',
      description: 'El contexto consolidado en Markdown se copió al portapapeles.',
      icon: 'i-lucide-check'
    })
  } catch (err) {
    toast.add({
      title: 'Error',
      description: 'No se pudo obtener el contexto consolidado.',
      color: 'error',
      icon: 'i-lucide-triangle-alert'
    })
  }
}

watch(
  () => isAuthorized.value,
  (authorized) => {
    if (authorized) {
      fetchInitiative()
      fetchConversations()
    }
  },
  { immediate: true }
)
</script>

<template lang="pug">
.space-y-6
  //- Wait for the auth state before deciding what to render.
  .flex.items-center.justify-center.py-16(v-if="!isReady")
    UIcon.size-6.animate-spin.text-muted(name="i-lucide-loader-circle")

  UAlert(
    v-else-if="!isAuthenticated"
    color="neutral"
    variant="subtle"
    icon="i-lucide-lock"
    title="Inicia sesión"
    description="Entra con tu cuenta de Google para ver la iniciativa."
  )

  .space-y-4(v-else-if="isAccessDenied")
    UAlert(
      color="error"
      variant="subtle"
      icon="i-lucide-shield-alert"
      title="Acceso restringido"
      :description="`Tu cuenta de Google (${deniedEmail ?? 'autenticada'}) no está autorizada para acceder a Datak Horizon. Si necesitas acceso, solicita autorización al equipo de administración.`"
    )
    .flex.justify-start
      UButton(
        icon="i-lucide-log-out"
        label="Cerrar sesión"
        color="neutral"
        variant="outline"
        @click="logout"
      )

  template(v-else-if="isAuthorized")
    UAlert(
      v-if="errorMessage"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="errorMessage"
    )

    .flex.items-center.justify-center.py-16(v-else-if="isLoading && !initiative")
      UIcon.size-6.animate-spin.text-muted(name="i-lucide-loader-circle")

    template(v-else-if="initiative")
      //- Header: back, title, status, Copy Link and Copy Context buttons
      .flex.flex-wrap.items-center.gap-3.pb-2.border-b.border-default
        UButton(
          to="/"
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="ghost"
          aria-label="Volver al dashboard"
          square
        )
        h1.text-2xl.font-semibold.truncate {{ initiative.title }}
        UBadge(
          :color="statusBadge(initiative.status).color"
          :label="statusBadge(initiative.status).label"
          variant="subtle"
        )

        .ml-auto.flex.items-center.gap-2
          UButton(
            icon="i-lucide-link"
            label="Copiar enlace"
            color="neutral"
            variant="outline"
            size="sm"
            @click="handleCopyLink"
          )
          UButton(
            icon="i-lucide-copy"
            label="Copiar Contexto"
            color="primary"
            size="sm"
            @click="handleCopyContext"
          )

      InitiativeFields(:initiative="initiative" @owner-updated="fetchInitiative")

      InitiativeDescription(:initiative="initiative")

      LinkedDocs(:initiative-id="id")

      //- Conversations are no longer offered; threads written before stay readable.
      section.space-y-3(v-if="conversations.length > 0")
        h2.text-sm.font-semibold.text-muted Conversaciones
        ConversationsTab(:initiative-id="id")
</template>
