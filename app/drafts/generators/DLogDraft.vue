<script setup>
import { ref } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import { generateDLogCode, decodeDLogSolution } from './dlogCodec.js'

const emit = defineEmits(['copy-code'])

const PRESETS = Array.of(
  { label: '5-bit Prime (3^x ≡ 13 mod 17)', a: '3', b: '13', m: '17', period: '16' },
  { label: '8-bit Prime (6^x ≡ 104 mod 251)', a: '6', b: '104', m: '251', period: '250' },
  { label: '10-bit Prime (2^x ≡ 1015 mod 1021)', a: '2', b: '1015', m: '1021', period: '340' }
)

const baseA = ref(PRESETS[0].a)
const targetB = ref(PRESETS[0].b)
const modulusM = ref(PRESETS[0].m)
const periodBound = ref(PRESETS[0].period)

const validationError = ref('')
let lastParamsSnapshot = null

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
  unsatMessage: 'UNSAT — No discrete logarithm x exists in [0, period).',
  onDecode: (inputVarsResults) => {
    const decoded = decodeDLogSolution(inputVarsResults, lastParamsSnapshot)
    if (!decoded) return null
    return {
      x: decoded.x,
      a: lastParamsSnapshot.a,
      b: lastParamsSnapshot.b,
      m: lastParamsSnapshot.m,
      period: lastParamsSnapshot.period
    }
  }
})

function clearState() {
  validationError.value = ''
  clearResult()
}

function applyPreset(preset) {
  baseA.value = preset.a
  targetB.value = preset.b
  modulusM.value = preset.m
  periodBound.value = preset.period
  clearState()
}

function parseBigIntField(raw, label) {
  const trimmed = String(raw ?? '').trim()
  if (!/^-?\d+$/.test(trimmed)) {
    throw new Error(`Invalid integer for "${label}".`)
  }
  return BigInt(trimmed)
}

function handleSolveDLog() {
  clearState()

  let aBig
  let bBig
  let mBig
  let periodBig

  try {
    aBig = parseBigIntField(baseA.value, 'a (base)')
    bBig = parseBigIntField(targetB.value, 'b (target)')
    mBig = parseBigIntField(modulusM.value, 'm (modulus)')

    if (mBig < 2n) {
      throw new Error('Modulus m must be >= 2.')
    }

    const rawPeriodTrimmed = String(periodBound.value ?? '').trim()
    if (rawPeriodTrimmed === '') {
      periodBig = mBig - 1n
      periodBound.value = periodBig.toString()
    } else {
      periodBig = parseBigIntField(rawPeriodTrimmed, 'period')
      if (periodBig < 1n) {
        throw new Error('Period must be >= 1.')
      }
    }
  } catch (err) {
    validationError.value = err.message
    return
  }

  const normalizedA = ((aBig % mBig) + mBig) % mBig
  const normalizedB = ((bBig % mBig) + mBig) % mBig

  lastParamsSnapshot = {
    a: normalizedA.toString(),
    b: normalizedB.toString(),
    m: mBig.toString(),
    period: periodBig.toString()
  }

  runGeneratedCode(generateDLogCode(normalizedA, normalizedB, mBig, periodBig))
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-toned">
      Solve the discrete logarithm problem
      <strong class="text-highlighted">a<sup>x</sup> ≡ b (mod m)</strong> by encoding binary modular
      exponentiation over the bits of <code>x</code> in <code>[0, period)</code>.
    </p>

    <UAlert
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      title="Note on Solver Hardness"
      description="Discrete logarithm is a classic one-way function — repeated modular multiplications widen interval bounds quickly and require heavy branching, so moduli above 10–12 bits can take significant time."
    />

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

    <UCard variant="subtle" :ui="{ body: 'p-4', footer: 'px-4 py-2.5 bg-elevated/80' }">
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        <label class="flex flex-col gap-1.5">
          <span class="font-mono text-xs font-semibold text-muted">a (Base)</span>
          <UInput
            v-model="baseA"
            type="text"
            inputmode="numeric"
            size="sm"
            :ui="{ base: 'font-mono font-semibold' }"
            :disabled="isCalculating"
          />
        </label>

        <label class="flex flex-col gap-1.5">
          <span class="font-mono text-xs font-semibold text-muted">b (Target)</span>
          <UInput
            v-model="targetB"
            type="text"
            inputmode="numeric"
            size="sm"
            :ui="{ base: 'font-mono font-semibold' }"
            :disabled="isCalculating"
          />
        </label>

        <label class="flex flex-col gap-1.5">
          <span class="font-mono text-xs font-semibold text-muted">m (Modulus)</span>
          <UInput
            v-model="modulusM"
            type="text"
            inputmode="numeric"
            size="sm"
            :ui="{ base: 'font-mono font-semibold' }"
            :disabled="isCalculating"
          />
        </label>

        <label class="flex flex-col gap-1.5">
          <span class="font-mono text-xs font-semibold text-muted">period (Order bound)</span>
          <UInput
            v-model="periodBound"
            type="text"
            inputmode="numeric"
            size="sm"
            placeholder="m - 1"
            :ui="{ base: 'font-mono font-semibold' }"
            :disabled="isCalculating"
          />
        </label>
      </div>

      <template #footer>
        <div class="flex flex-wrap items-center justify-between gap-2.5">
          <code class="font-mono text-xs text-highlighted">
            {{ baseA || 'a' }}^x ≡ {{ targetB || 'b' }} (mod {{ modulusM || 'm' }}), 0 ≤ x &lt;
            {{ periodBound || 'm - 1' }}
          </code>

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
            label="Find x"
            color="primary"
            variant="solid"
            size="xs"
            icon="i-lucide-play"
            @click="handleSolveDLog"
          />
        </div>
      </template>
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
      :description="progressMsg || 'Compiling modular exponentiation constraints and solving...'"
    />

    <UAlert
      v-else-if="solveStatus && solveStatus !== 'SAT'"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-x"
      :description="solveStatus"
    />

    <UCard v-if="solutionResult" variant="subtle" class="border-l-4 border-l-success">
      <div class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2.5">
            <UBadge label="SAT" color="success" variant="subtle" size="sm" />
            <span class="text-sm text-highlighted font-mono">
              x = <strong>{{ solutionResult.x }}</strong>
            </span>
          </div>

          <UBadge
            v-if="solveStats"
            :label="`${solveStats.duration} ms`"
            color="neutral"
            variant="subtle"
            size="sm"
            class="font-mono"
          />
        </div>

        <code class="font-mono text-xs text-muted">
          {{ solutionResult.a }}^{{ solutionResult.x }} ≡ {{ solutionResult.b }} (mod
          {{ solutionResult.m }})
        </code>
      </div>
    </UCard>
  </div>
</template>
