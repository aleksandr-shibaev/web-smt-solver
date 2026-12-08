<script setup>
import { ref, computed } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import { generateNQueensCode, decodeNQueensSolution } from './nQueensCodec.js'

const emit = defineEmits(['copy-code'])

const MIN_BOARD_SIZE = 4
const MAX_BOARD_SIZE = 20
const PRESET_SIZES = Array.of(4, 8, 12, 16, 20)

const boardSize = ref(8)
const pinnedSet = ref(new Set())
const validationError = ref('')
let solvedSizeSnapshot = 8

const {
  isCalculating,
  progressMsg,
  solution: solutionResult,
  status: solveStatus,
  stats: solveStats,
  isOutdated,
  clearResult,
  markOutdated,
  runGeneratedCode,
  stop
} = useDraftSolver({
  emit,
  unsatMessage: 'UNSAT — No valid N-Queens arrangement exists with these pinned queens.',
  onDecode: (inputVarsResults) => decodeNQueensSolution(solvedSizeSnapshot, inputVarsResults)
})

const solvedQueensSet = computed(() => {
  if (!solutionResult.value || solutionResult.value.size !== boardSize.value) {
    return new Set()
  }
  return new Set(solutionResult.value.queens.map((q) => `${q.r},${q.c}`))
})

const boardCells = computed(() => {
  const n = boardSize.value
  const list = Array.of()
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const key = `${r},${c}`
      const isPinned = pinnedSet.value.has(key)
      const isSolvedQueen = solvedQueensSet.value.has(key)
      list.push({
        key,
        r,
        c,
        isDark: (r + c) % 2 === 1,
        isPinned,
        isSolvedQueen,
        hasQueen: isPinned || isSolvedQueen
      })
    }
  }
  return list
})

function clampSize(val) {
  const num = Math.floor(Number(val) || 8)
  return Math.max(MIN_BOARD_SIZE, Math.min(MAX_BOARD_SIZE, num))
}

function setBoardSize(newSize) {
  boardSize.value = clampSize(newSize)
  pinnedSet.value = new Set()
  validationError.value = ''
  clearResult()
}

function handleSizeInput(event) {
  const raw = Number(event.target.value)
  if (!Number.isFinite(raw)) {
    event.target.value = String(boardSize.value)
    return
  }
  const clamped = clampSize(raw)
  event.target.value = String(clamped)
  setBoardSize(clamped)
}

function toggleCellPin(r, c) {
  if (isCalculating.value) return
  validationError.value = ''
  const key = `${r},${c}`
  const next = new Set(pinnedSet.value)

  if (next.has(key)) {
    next.delete(key)
  } else {
    for (const existing of next) {
      if (existing.startsWith(`${r},`)) {
        next.delete(existing)
      }
    }
    next.add(key)
  }

  pinnedSet.value = next
  if (solutionResult.value) {
    markOutdated()
  }
}

function clearPins() {
  if (isCalculating.value) return
  pinnedSet.value = new Set()
  validationError.value = ''
  if (solutionResult.value) {
    markOutdated()
  }
}

function handleSolveQueens() {
  validationError.value = ''
  const n = clampSize(boardSize.value)
  boardSize.value = n
  solvedSizeSnapshot = n

  const pinnedList = Array.from(pinnedSet.value).map((key) => {
    const parts = key.split(',')
    return { r: Number(parts.at(0)), c: Number(parts.at(1)) }
  })

  runGeneratedCode(generateNQueensCode(n, pinnedList))
}
</script>
<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-toned">
      Place <strong class="text-highlighted">N queens</strong> on an
      <strong class="text-highlighted">N×N</strong> chessboard (4 to 20) so that no two queens
      attack each other. Click any square to pin/unpin a queen before solving.
    </p>

    <UCard variant="subtle" :ui="{ body: 'p-0 sm:p-0' }">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-3">
            <label class="flex items-center gap-2 font-mono text-xs font-semibold text-highlighted">
              <span>Board Size (N):</span>
              <UInput
                :model-value="boardSize"
                type="text"
                inputmode="numeric"
                size="xs"
                class="w-14"
                :ui="{ base: 'font-mono font-bold text-center' }"
                :disabled="isCalculating"
                @change="handleSizeInput"
              />
            </label>

            <div class="inline-flex flex-wrap gap-1">
              <UButton
                v-for="sz in PRESET_SIZES"
                :key="sz"
                :label="`${sz}×${sz}`"
                size="xs"
                :color="boardSize === sz ? 'primary' : 'neutral'"
                :variant="boardSize === sz ? 'soft' : 'outline'"
                class="font-mono"
                :disabled="isCalculating"
                @click="setBoardSize(sz)"
              />
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <UButton
              v-if="pinnedSet.size > 0"
              :label="`Clear Pins (${pinnedSet.size})`"
              color="neutral"
              variant="outline"
              size="xs"
              icon="i-lucide-x"
              class="font-mono"
              :disabled="isCalculating"
              @click="clearPins"
            />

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
              :label="`Solve ${boardSize}-Queens`"
              color="primary"
              variant="solid"
              size="xs"
              icon="i-lucide-play"
              @click="handleSolveQueens"
            />
          </div>
        </div>
      </template>

      <div class="flex flex-col items-center gap-3 py-5 px-4 bg-elevated/40">
        <div
          class="grid w-full border-2 border-accented rounded-md overflow-hidden select-none"
          :style="{
            gridTemplateColumns: `repeat(${boardSize}, 1fr)`,
            maxWidth: `${Math.min(500, boardSize * 44)}px`
          }"
          role="grid"
          :aria-label="`${boardSize} by ${boardSize} chessboard`"
        >
          <button
            v-for="cell in boardCells"
            :key="cell.key"
            type="button"
            :class="[
              'aspect-square p-0 border-none flex items-center justify-center text-[clamp(0.9rem,2.4vw,1.55rem)] leading-none cursor-pointer outline-none transition-colors hover:ring-2 hover:ring-inset hover:ring-primary',
              cell.isPinned
                ? 'bg-warning/25 ring-2 ring-inset ring-warning text-warning'
                : cell.isDark
                  ? 'bg-slate-800 dark:bg-slate-900'
                  : 'bg-slate-300 dark:bg-slate-700/80',
              !cell.isPinned && cell.isSolvedQueen
                ? isOutdated
                  ? 'text-muted opacity-65'
                  : 'text-primary'
                : ''
            ]"
            :title="`Row ${cell.r + 1}, Col ${cell.c + 1}`"
            @click="toggleCellPin(cell.r, cell.c)"
          >
            {{ cell.hasQueen ? '♛' : '' }}
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-4 font-mono text-xs text-muted">
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 inline-block bg-warning/25 border border-warning rounded-xs" />
            Pinned by you
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 inline-block bg-primary/20 border border-primary rounded-xs" />
            Found by solver
          </span>
        </div>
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
      :description="progressMsg || `Compiling ${boardSize}-Queens constraints and solving...`"
    />

    <UAlert
      v-else-if="solveStatus && solveStatus !== 'SAT'"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-x"
      :description="solveStatus"
    />

    <UCard
      v-if="solutionResult"
      variant="subtle"
      :class="['border-l-4', isOutdated ? 'border-l-warning' : 'border-l-success']"
    >
      <div class="flex flex-col gap-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2.5">
            <UBadge
              :label="isOutdated ? 'OUTDATED' : 'SAT'"
              :color="isOutdated ? 'warning' : 'success'"
              variant="subtle"
              size="sm"
            />
            <span class="text-sm text-highlighted">
              Valid <strong>{{ solutionResult.size }}-Queens</strong> placement found
            </span>
          </div>

          <UBadge
            v-if="solveStats && !isOutdated"
            :label="`${solveStats.duration} ms`"
            color="neutral"
            variant="subtle"
            size="sm"
            class="font-mono"
          />
        </div>

        <div class="font-mono text-xs text-muted leading-relaxed">
          <strong class="text-toned">Coordinates (row, col):</strong>
          <code class="ml-1 text-highlighted">
            {{ solutionResult.queens.map((q) => `(${q.r + 1}, ${q.c + 1})`).join(' · ') }}
          </code>
        </div>
      </div>
    </UCard>
  </div>
</template>
