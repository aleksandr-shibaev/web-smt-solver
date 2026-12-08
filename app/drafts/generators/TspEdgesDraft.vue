<script setup>
import { ref, computed } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import TspResultCard from './TspResultCard.vue'
import {
  parseWeightedEdges,
  generateTspEdgesCode,
  decodeTspEdgesSolution
} from './tspEdgesCodec.js'

const emit = defineEmits(['copy-code'])

const PRESETS = Array.of(
  {
    label: '4 Cities (Undirected Complete Graph, optimal = 80)',
    edgesText: ['v1 v2 10', 'v1 v3 15', 'v1 v4 20', 'v2 v3 35', 'v2 v4 25', 'v3 v4 30'].join('\n')
  },
  {
    label: '4 Cities (Asymmetric Directed Arcs, optimal = 35)',
    edgesText: [
      'v1 -> v2 10',
      'v1 -> v3 15',
      'v1 -> v4 20',
      'v2 -> v1 5',
      'v2 -> v3 9',
      'v2 -> v4 10',
      'v3 -> v1 6',
      'v3 -> v2 13',
      'v3 -> v4 12',
      'v4 -> v1 8',
      'v4 -> v2 8',
      'v4 -> v3 9'
    ].join('\n')
  },
  {
    label: '6 Cities (Sparse Undirected Graph, optimal = 23)',
    edgesText: [
      'c1 c2 4',
      'c1 c3 2',
      'c1 c6 7',
      'c2 c3 5',
      'c2 c4 3',
      'c3 c5 4',
      'c4 c5 2',
      'c4 c6 6',
      'c5 c6 4'
    ].join('\n')
  }
)

const edgesInput = ref(PRESETS.at(0).edgesText)
const validationError = ref('')

let lastVerticesSnapshot = Array.of()
let lastWeightsSnapshot = {}

const parsedPreview = computed(() => parseWeightedEdges(edgesInput.value))

const vertexCountPreview = computed(() => {
  const set = new Set()
  for (const e of parsedPreview.value.edges) {
    set.add(e.u)
    set.add(e.v)
  }
  return set.size
})

const {
  isCalculating,
  progressMsg,
  solution: solutionResult,
  status: solveStatus,
  stats: solveStats,
  clearResult,
  runGeneratedCode,
  stop
} = useDraftSolver({
  emit,
  unsatMessage: 'UNSAT — No Hamiltonian cycle exists in this graph.',
  onDecode: (inputVarsResults) =>
    decodeTspEdgesSolution(lastVerticesSnapshot, lastWeightsSnapshot, inputVarsResults)
})

function clearState() {
  validationError.value = ''
  clearResult()
}

function applyPreset(preset) {
  edgesInput.value = preset.edgesText
  clearState()
}

function handleSolveTsp() {
  clearState()

  const { edges, error } = parseWeightedEdges(edgesInput.value)
  if (error) {
    validationError.value = error
    return
  }

  try {
    const generated = generateTspEdgesCode(edges)
    lastVerticesSnapshot = generated.vertices
    lastWeightsSnapshot = generated.edgeWeights

    runGeneratedCode(generated.code)
  } catch (err) {
    validationError.value = err.message
  }
}
</script>
<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-toned">
      Find the shortest Hamiltonian cycle using undirected edges (<code>v1 v2 w</code>) or directed
      asymmetric arcs (<code>v1 -> v2 w</code>).
    </p>

    <div class="flex flex-wrap items-center gap-2">
      <span class="font-mono text-xs font-semibold text-muted">Presets:</span>
      <div class="flex flex-wrap gap-1.5">
        <UButton
          v-for="preset in PRESETS"
          :key="preset.label"
          :label="preset.label"
          size="xs"
          color="neutral"
          variant="outline"
          class="font-mono"
          :disabled="isCalculating"
          @click="applyPreset(preset)"
        />
      </div>
    </div>

    <UCard variant="subtle" :ui="{ body: 'p-0 sm:p-0' }">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2 font-mono text-xs text-muted">
            <span>
              <strong class="text-highlighted">{{ vertexCountPreview }}</strong> vertices
            </span>
            <span class="text-dimmed">·</span>
            <span>
              <strong class="text-highlighted">{{ parsedPreview.edges.length }}</strong> directed
              arcs
            </span>
            <span class="text-dimmed">(<code>v1 v2 w</code> or <code>v1 -> v2 w</code>)</span>
          </div>

          <UButton
            v-if="isCalculating"
            label="Stop Solving"
            color="error"
            variant="solid"
            size="xs"
            icon="i-lucide-square"
            @click="stop"
          />
          <UButton
            v-else
            label="Find Shortest Tour"
            color="primary"
            variant="solid"
            size="xs"
            icon="i-lucide-play"
            @click="handleSolveTsp"
          />
        </div>
      </template>

      <UTextarea
        v-model="edgesInput"
        :rows="9"
        placeholder="v1 v2 10&#10;v1 -> v3 15&#10;v3 -> v1 6"
        :disabled="isCalculating"
        spellcheck="false"
        variant="none"
        :ui="{ base: 'font-mono text-sm leading-relaxed p-3.5' }"
      />
    </UCard>

    <UAlert
      v-if="validationError"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :description="validationError"
    />

    <UAlert
      v-if="isCalculating"
      color="neutral"
      variant="subtle"
      icon="i-lucide-loader-circle"
      :ui="{ icon: 'animate-spin', description: 'font-mono text-xs italic' }"
      :description="progressMsg || 'Running binary search over Hamiltonian cycles...'"
    />

    <UAlert
      v-else-if="solveStatus && solveStatus !== 'SAT'"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-x"
      :description="solveStatus"
    />

    <TspResultCard v-if="solutionResult" :solution="solutionResult" :stats="solveStats" />
  </div>
</template>
