<script setup>
import { ref, computed } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import TspResultCard from './TspResultCard.vue'
import {
  parseDistanceMatrix,
  generateTspEdgesCode,
  decodeTspEdgesSolution
} from './tspEdgesCodec.js'

const emit = defineEmits(['copy-code'])

const PRESETS = Array.of(
  {
    label: '4×4 Symmetric Matrix (optimal = 80)',
    matrixText: ['0  10 15 20', '10 0  35 25', '15 35 0  30', '20 25 30 0'].join('\n')
  },
  {
    label: '4×4 Asymmetric TSP — Textbook Example (optimal = 35)',
    matrixText: ['0  10 15 20', '5  0  9  10', '6  13 0  12', '8  8  9  0'].join('\n')
  },
  {
    label: '5×5 Sparse Asymmetric Matrix with "_" (optimal = 19)',
    matrixText: ['0 3 _ 8 _', '_ 0 4 2 7', '6 _ 0 _ 3', '5 _ 9 0 4', '2 6 _ _ 0'].join('\n')
  }
)

const matrixInput = ref(PRESETS.at(0).matrixText)
const validationError = ref('')

let lastVerticesSnapshot = Array.of()
let lastWeightsSnapshot = {}

const parsedPreview = computed(() => parseDistanceMatrix(matrixInput.value))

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
  unsatMessage: 'UNSAT — No Hamiltonian cycle exists in this distance matrix.',
  onDecode: (inputVarsResults) =>
    decodeTspEdgesSolution(lastVerticesSnapshot, lastWeightsSnapshot, inputVarsResults)
})

function clearState() {
  validationError.value = ''
  clearResult()
}

function applyPreset(preset) {
  matrixInput.value = preset.matrixText
  clearState()
}

function handleSolveTsp() {
  clearState()

  const { edges, error } = parseDistanceMatrix(matrixInput.value)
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
      Find the shortest Hamiltonian tour from a symmetric or asymmetric
      <strong class="text-highlighted">N×N distance matrix</strong> (use <code>_</code> or
      <code>0</code> off-diagonal for missing arcs).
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
              <strong class="text-highlighted"
                >{{ parsedPreview.size }}×{{ parsedPreview.size }}</strong
              >
              matrix
            </span>
            <span class="text-dimmed">·</span>
            <span>
              <strong class="text-highlighted">{{ parsedPreview.edges.length }}</strong> directed
              arcs
            </span>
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
        v-model="matrixInput"
        :rows="7"
        placeholder="0  10 15 20&#10;5  0  9  10&#10;6  13 0  12&#10;8  8  9  0"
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
      :description="progressMsg || 'Converting matrix to directed arc constraints and solving...'"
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
