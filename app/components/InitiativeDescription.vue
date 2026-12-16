<script setup lang="ts">
import type { InitiativeDetail } from '~~/shared/types/initiative'

const props = defineProps<{
  initiative: InitiativeDetail
}>()

const { updateInitiative } = useInitiative(props.initiative.id)
const toast = useToast()

const isEditing = ref(false)
const editDesc = ref('')
const isSaving = ref(false)

function startEdit() {
  editDesc.value = props.initiative.description || ''
  isEditing.value = true
}

async function saveEdit() {
  isSaving.value = true
  try {
    const success = await updateInitiative({ description: editDesc.value.trim() || null })
    if (success) {
      isEditing.value = false
    } else {
      toast.add({
        title: 'Error',
        description: 'No se pudo guardar la descripción.',
        color: 'error',
        icon: 'i-lucide-triangle-alert'
      })
    }
  } finally {
    isSaving.value = false
  }
}
</script>

<template lang="pug">
section.space-y-2
  .flex.items-center.justify-between.gap-2
    h2.text-sm.font-semibold.text-muted Descripción
    UButton(
      v-if="!isEditing"
      icon="i-lucide-pencil"
      size="xs"
      variant="ghost"
      color="neutral"
      label="Editar"
      @click="startEdit"
    )

  .space-y-3(v-if="isEditing")
    UTextarea(
      v-model="editDesc"
      placeholder="Escribe la descripción de la iniciativa..."
      class="w-full"
      :rows="6"
      autoresize
      autofocus
    )
    .flex.items-center.justify-end.gap-2
      UButton(
        label="Cancelar"
        color="neutral"
        variant="ghost"
        size="xs"
        @click="isEditing = false"
      )
      UButton(
        label="Guardar"
        color="primary"
        size="xs"
        :loading="isSaving"
        @click="saveEdit"
      )
  template(v-else)
    p.text-sm.whitespace-pre-wrap(v-if="initiative.description") {{ initiative.description }}
    p.text-sm.text-dimmed(v-else) Sin descripción todavía.
</template>
