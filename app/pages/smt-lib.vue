<script setup>
useSeoMeta({
  title: 'SMT-LIB Solver — E0 Equation Language',
  description: 'SMT-LIB v2 (QF_NIA / QF_BV) solver interface — coming soon.'
})
</script>

<template>
  <UContainer class="py-12">
    <UPageHeader title="SMT-LIB Solver" description="SMT-LIB v2 · QF_NIA / QF_BV">
      <template #links>
        <UBadge
          label="NOT IMPLEMENTED YET"
          color="warning"
          variant="subtle"
          size="md"
          icon="i-lucide-construction"
        />
      </template>
    </UPageHeader>

    <div class="mt-8">
      <UCard variant="subtle">
        <div class="flex flex-col items-center justify-center text-center py-12 px-4 gap-4">
          <UIcon name="i-lucide-terminal-square" class="size-10 text-muted" />

          <div class="space-y-1.5 max-w-md">
            <h2 class="text-lg font-semibold text-highlighted">SMT-LIB Solver</h2>
            <p class="text-sm font-mono text-toned">SMT-LIB v2 · QF_NIA / QF_BV</p>
            <p class="text-sm text-muted pt-1">NOT IMPLEMENTED YET</p>
          </div>
        </div>
      </UCard>
    </div>
  </UContainer>
</template>
