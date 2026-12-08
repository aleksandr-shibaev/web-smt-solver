<script setup>
const props = defineProps({
  surround: {
    type: Array,
    default: () => []
  }
})

const prev = computed(() => props.surround?.[0] || null)
const next = computed(() => props.surround?.[1] || null)
</script>

<template>
  <nav aria-label="Page navigation" class="flex items-center gap-1">
    <UTooltip :text="prev?.title" :disabled="!prev">
      <UButton
        :to="prev?.path"
        :disabled="!prev"
        icon="i-lucide-arrow-left"
        variant="ghost"
        color="neutral"
        size="xs"
        class="text-toned hover:text-highlighted hover:bg-elevated disabled:opacity-100 disabled:text-dimmed disabled:hover:bg-transparent disabled:cursor-default"
      >
        Prev
      </UButton>
    </UTooltip>

    <UTooltip :text="next?.title" :disabled="!next">
      <UButton
        :to="next?.path"
        :disabled="!next"
        trailing-icon="i-lucide-arrow-right"
        variant="ghost"
        color="neutral"
        size="xs"
        class="text-toned hover:text-highlighted hover:bg-elevated disabled:opacity-100 disabled:text-dimmed disabled:hover:bg-transparent disabled:cursor-default"
      >
        Next
      </UButton>
    </UTooltip>
  </nav>
</template>
