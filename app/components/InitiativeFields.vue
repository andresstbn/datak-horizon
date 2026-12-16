<script setup lang="ts">
import type { InitiativeDetail, InitiativeStatus, PriorityLevel } from '~~/shared/types/initiative'

const props = defineProps<{
  initiative: InitiativeDetail
}>()

const emit = defineEmits<{
  ownerUpdated: []
}>()

const { updateInitiative } = useInitiative(props.initiative.id)
const toast = useToast()

const statusOptions: { label: string, value: InitiativeStatus }[] = [
  { label: 'Descubrimiento', value: 'discovery' },
  { label: 'Refinamiento', value: 'refinement' },
  { label: 'Listo', value: 'ready' },
  { label: 'En desarrollo', value: 'in_development' },
  { label: 'QA', value: 'qa' },
  { label: 'Desplegado', value: 'released' },
  { label: 'Bloqueado', value: 'blocked' },
  { label: 'Cancelado', value: 'cancelled' }
]

const priorityOptions: { label: string, value: PriorityLevel }[] = [
  { label: 'Alta', value: 'high' },
  { label: 'Media', value: 'medium' },
  { label: 'Baja', value: 'low' }
]

/** `YYYY-MM-DD` in the viewer's timezone, as the date input expects. */
function toDateInputValue(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const committedDate = computed(() => toDateInputValue(props.initiative.committedDate))

/** Each field saves on change; a failed save leaves the stored value in place. */
async function save(data: Partial<InitiativeDetail>) {
  const success = await updateInitiative(data)
  if (!success) {
    toast.add({
      title: 'Error',
      description: 'No se pudo guardar el cambio.',
      color: 'error',
      icon: 'i-lucide-triangle-alert'
    })
  }
}

function saveCommittedDate(event: Event) {
  const day = (event.target as HTMLInputElement).value
  if (day === committedDate.value) return
  // Noon local time keeps the calendar day stable across timezones.
  save({ committedDate: day ? new Date(`${day}T12:00:00`).toISOString() : null })
}
</script>

<template lang="pug">
.grid.grid-cols-2.gap-x-6.gap-y-3.rounded-xl.border.border-default.bg-elevated.p-4(
  class="md:grid-cols-3 lg:grid-cols-5"
)
  .space-y-1
    p.text-xs.text-muted Estado
    USelect(
      :model-value="initiative.status"
      :items="statusOptions"
      size="sm"
      class="w-full"
      @update:model-value="save({ status: $event })"
    )
  .space-y-1
    p.text-xs.text-muted Prioridad
    USelect(
      :model-value="initiative.priority"
      :items="priorityOptions"
      size="sm"
      class="w-full"
      @update:model-value="save({ priority: $event })"
    )
  .space-y-1
    p.text-xs.text-muted Responsable funcional
    InitiativeOwnerSelect(
      :owner="initiative.functionalOwner"
      :initiative-id="initiative.id"
      field="functionalOwnerId"
      @updated="emit('ownerUpdated')"
    )
  .space-y-1
    p.text-xs.text-muted Responsable técnico
    InitiativeOwnerSelect(
      :owner="initiative.technicalOwner"
      :initiative-id="initiative.id"
      field="technicalOwnerId"
      @updated="emit('ownerUpdated')"
    )
  .space-y-1
    p.text-xs.text-muted Fecha comprometida
    UInput(
      :model-value="committedDate"
      type="date"
      size="sm"
      class="w-full"
      @change="saveCommittedDate"
    )
</template>
