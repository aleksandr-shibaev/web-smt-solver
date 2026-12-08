<script setup>
import { ref, computed } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import {
  parseNumbersList,
  generateSubsetSumCode,
  decodeSubsetSumSolution
} from './subsetSumCodec.js'

const emit = defineEmits(['copy-code'])

const PRESETS = Array.of(
  {
    label: 'Positive Set (target = 9)',
    target: '9',
    numbersText: `[${Array.of(3, 34, 4, 12, 5, 2).join(', ')}]`
  },
  {
    label: 'With Negatives (target = 0)',
    target: '0',
    numbersText: `[${Array.of(-7, -3, -2, 5, 8).join(', ')}]`
  },
  {
    label: '10 elements (target = 100)',
    target: '100',
    numbersText: `[${Array.of(15, 22, 14, 26, 32, 9, 16, 8, 41, 19).join(', ')}]`
  }
)

const targetSumInput = ref(PRESETS[0].target)
const numbersInput = ref(PRESETS[0].numbersText)
const validationError = ref('')

let lastNumbersSnapshot = Array.of()
let lastTargetSnapshot = '0'

const parsedPreviewNumbers = computed(() => parseNumbersList(numbersInput.value) || Array.of())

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
  onDecode: (inputVarsResults) => {
    const decoded = decodeSubsetSumSolution(
      lastNumbersSnapshot,
      inputVarsResults,
      BigInt(lastTargetSnapshot)
    )
    if (!decoded) return null
    return {
      target: lastTargetSnapshot,
      pickedItems: decoded.pickedItems,
      bitVector: decoded.bitVector
    }
  }
})

const displayStatus = computed(() => {
  if (solveStatus.value === 'UNSAT — No valid solution exists.') {
    return `UNSAT — No subset sums to ${lastTargetSnapshot}.`
  }
  return solveStatus.value
})

function clearState() {
  validationError.value = ''
  clearResult()
}

function applyPreset(preset) {
  targetSumInput.value = preset.target
  numbersInput.value = preset.numbersText
  clearState()
}

function handleSolveSubsetSum() {
  clearState()

  const trimmedTarget = String(targetSumInput.value ?? '').trim()
  if (!/^-?\d+$/.test(trimmedTarget)) {
    validationError.value = 'Target sum must be a valid integer.'
    return
  }

  const parsedNums = parseNumbersList(numbersInput.value)
  if (!parsedNums || parsedNums.length === 0) {
    validationError.value = 'Enter at least one integer in the set.'
    return
  }

  const targetBig = BigInt(trimmedTarget)
  lastNumbersSnapshot = parsedNums
  lastTargetSnapshot = targetBig.toString()

  runGeneratedCode(generateSubsetSumCode(targetBig, parsedNums))
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-toned">
      Find a subset of integers whose sum equals
      <strong class="text-highlighted">Target Sum</strong>. Supports both positive and negative
      numbers.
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
          <label class="flex items-center gap-2.5 font-mono text-xs font-semibold text-highlighted">
            <span>Target Sum (S)</span>
            <UInput
              v-model="targetSumInput"
              type="text"
              inputmode="numeric"
              size="xs"
              class="w-28"
              :ui="{ base: 'font-mono font-bold' }"
              :disabled="isCalculating"
            />
          </label>

          <div class="flex flex-wrap items-center gap-2">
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
              label="Find Subset"
              color="primary"
              variant="solid"
              size="xs"
              icon="i-lucide-play"
              @click="handleSolveSubsetSum"
            />
          </div>
        </div>
      </template>

      <div class="flex flex-col">
        <div
          class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-elevated/80 border-b border-default font-mono text-xs"
        >
          <span class="font-semibold text-toned">
            Numbers Set ({{ parsedPreviewNumbers.length }} elements)
          </span>
          <span class="text-muted">Format: [3, -7, 12, 5] or space/comma separated</span>
        </div>

        <UTextarea
          v-model="numbersInput"
          :rows="3"
          placeholder="[3, 34, 4, 12, 5, 2]"
          :disabled="isCalculating"
          spellcheck="false"
          variant="none"
          :ui="{ base: 'font-mono text-sm leading-relaxed p-3.5' }"
        />
      </div>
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
      :description="progressMsg || 'Compiling Subset Sum constraints and solving...'"
    />

    <UAlert
      v-else-if="displayStatus && displayStatus !== 'SAT'"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-x"
      :description="displayStatus"
    />

    <UCard v-if="solutionResult" variant="subtle" class="border-l-4 border-l-success">
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2.5">
            <UBadge label="SAT" color="success" variant="subtle" size="sm" />
            <span class="text-sm font-medium text-highlighted">
              Subset found ({{ solutionResult.pickedItems.length }} elements)
            </span>
          </div>

          <UBadge
            v-if="solveStats"
            :label="`${solveStats.duration} ms · ${solveStats.vars} vars · ${solveStats.clauses} clauses`"
            color="neutral"
            variant="subtle"
            size="sm"
            class="font-mono"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <div
            v-for="item in solutionResult.pickedItems"
            :key="item.varName"
            class="flex items-center gap-2.5 px-2.5 py-1.5 font-mono text-xs bg-elevated/60 border border-default rounded-md"
          >
            <code class="font-bold text-primary">{{ item.varName }}</code>
            <span class="font-bold text-highlighted">{{ item.value }}</span>
          </div>
        </div>

        <div class="pt-2.5 border-t border-default font-mono text-xs text-muted">
          <strong class="text-toned">Sum:</strong>
          {{ solutionResult.target }} =
          <span class="text-highlighted">
            {{
              solutionResult.pickedItems.length > 0
                ? solutionResult.pickedItems.map((it) => it.value).join(' + ')
                : '0 (empty subset)'
            }}
          </span>
        </div>
      </div>
    </UCard>
  </div>
</template>
