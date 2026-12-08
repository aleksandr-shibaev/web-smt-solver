<script setup>
import { computed } from 'vue'

const props = defineProps({
  solution: {
    type: Object,
    required: true
  },
  stats: {
    type: Object,
    default: null
  },
  isOutdated: {
    type: Boolean,
    default: false
  },
  liveCost: {
    type: String,
    default: null
  },
  liveSteps: {
    type: Array,
    default: null
  },
  showSteps: {
    type: Boolean,
    default: true
  }
})

const displayCost = computed(() =>
  props.isOutdated && props.liveCost !== null ? props.liveCost : props.solution.minCost
)

const displaySteps = computed(() =>
  props.isOutdated && props.liveSteps ? props.liveSteps : props.solution.steps
)
</script>

<template>
  <UCard
    variant="subtle"
    :class="['border-l-4', isOutdated ? 'border-l-warning' : 'border-l-success']"
  >
    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2.5">
          <UBadge
            :label="isOutdated ? 'OUTDATED' : 'OPTIMAL'"
            :color="isOutdated ? 'warning' : 'success'"
            variant="subtle"
            size="sm"
          />
          <span class="text-sm text-highlighted">
            {{ isOutdated ? 'Previous Tour Cost:' : 'Min Tour Cost:' }}
            <strong>{{ displayCost }}</strong>
          </span>
          <span v-if="isOutdated" class="font-mono text-xs text-warning">
            (graph modified — click Find Shortest Tour to re-optimize)
          </span>
        </div>

        <UBadge
          v-if="stats && !isOutdated"
          :label="`${stats.duration} ms`"
          color="neutral"
          variant="subtle"
          size="sm"
          class="font-mono"
        />
      </div>

      <div class="px-3 py-2 font-mono text-xs bg-elevated/60 border border-default rounded-md">
        <strong class="text-toned">Tour:</strong>
        <code class="ml-1.5 text-highlighted">{{ solution.path.join(' → ') }}</code>
      </div>

      <div v-if="showSteps" class="flex flex-col gap-1.5">
        <div
          v-for="(step, idx) in displaySteps"
          :key="`${step.from}-${step.to}-${idx}`"
          class="flex items-center justify-between gap-2.5 px-2.5 py-1.5 font-mono text-xs bg-elevated/60 border border-default rounded-md"
        >
          <span class="min-w-6 text-dimmed">{{ idx + 1 }}.</span>
          <span class="flex-1 text-highlighted">
            <strong>{{ step.from }}</strong> → <strong>{{ step.to }}</strong>
          </span>
          <span class="text-muted">
            weight: <strong class="text-primary">{{ step.weight }}</strong>
          </span>
        </div>
      </div>

      <div class="pt-2.5 border-t border-default font-mono text-xs text-muted">
        <strong class="text-toned">Sum:</strong>
        {{ displayCost }} =
        <span class="text-highlighted">
          {{ displaySteps.map((s) => s.weight).join(' + ') }}
        </span>
      </div>
    </div>
  </UCard>
</template>
