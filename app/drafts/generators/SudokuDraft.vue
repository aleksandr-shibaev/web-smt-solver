<script setup>
import { ref, onMounted } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import { generateSudokuCode, decodeSudokuSolution } from './sudokuCodec.js'

const emit = defineEmits(['copy-code'])

const _ = null

const DEFAULT_SUDOKU_GRID = Array.of(
  Array.of(5, 3, _, _, 7, _, _, _, _),
  Array.of(6, _, _, 1, 9, 5, _, _, _),
  Array.of(_, 9, 8, _, _, _, _, 6, _),
  Array.of(8, _, _, _, 6, _, _, _, 3),
  Array.of(4, _, _, 8, _, 3, _, _, 1),
  Array.of(7, _, _, _, 2, _, _, _, 6),
  Array.of(_, 6, _, _, _, _, 2, 8, _),
  Array.of(_, _, _, 4, 1, 9, _, _, 5),
  Array.of(_, _, _, _, 8, _, _, 7, 9)
)

const TEXT_FORMAT_PLACEHOLDER = `[
  [5, 3, _,  _, 7, _,  _, _, _],
  [6, _, _,  1, 9, 5,  _, _, _],
  [_, 9, 8,  _, _, _,  _, 6, _],
  [8, _, _,  _, 6, _,  _, _, 3],
  [4, _, _,  8, _, 3,  _, _, 1],
  [7, _, _,  _, 2, _,  _, _, 6],
  [_, 6, _,  _, _, _,  2, 8, _],
  [_, _, _,  4, 1, 9,  _, _, 5],
  [_, _, _,  _, 8, _,  _, 7, 9]
]`

function gridToCells(grid) {
  return grid
    .flat()
    .slice(0, 81)
    .map((val) => {
      const num = Number(val)
      return Number.isInteger(num) && num >= 1 && num <= 9
        ? { value: num, isGiven: true }
        : { value: null, isGiven: false }
    })
}

function cellsToFormattedText(cellList) {
  const lines = []
  for (let r = 0; r < 9; r++) {
    const rowTokens = []
    for (let c = 0; c < 9; c++) {
      const val = cellList[r * 9 + c]?.value
      const ch = val >= 1 && val <= 9 ? String(val) : '_'
      rowTokens.push(c === 2 || c === 5 ? `${ch}, ` : `${ch},`)
    }
    const commaSuffix = r < 8 ? ',' : ''
    lines.push(`  [${rowTokens.join(' ').replace(/,\s*$/, '')}]${commaSuffix}`)
  }
  return `[\n${lines.join('\n')}\n]`
}

function parseRawTextToMatrix(rawText) {
  const tokens = String(rawText || '').match(/[1-9_0]/g)
  if (!tokens || tokens.length !== 81) {
    return null
  }

  const matrix = []
  for (let r = 0; r < 9; r++) {
    const row = []
    for (let c = 0; c < 9; c++) {
      const ch = tokens[r * 9 + c]
      const num = Number(ch)
      row.push(num >= 1 && num <= 9 ? num : 0)
    }
    matrix.push(row)
  }
  return matrix
}

const inputMode = ref('grid')
const cells = ref(gridToCells(DEFAULT_SUDOKU_GRID))
const rawTextInput = ref(cellsToFormattedText(cells.value))
const textParseError = ref('')

const selectedIndex = ref(0)
const cellRefs = ref(Array.of())
let lastInputSnapshot = null

const {
  isCalculating,
  progressMsg,
  solution: solvedBoard,
  status: solveStatus,
  stats: solveStats,
  clearResult,
  runGeneratedCode,
  stop
} = useDraftSolver({
  emit,
  unsatMessage: 'UNSAT — No valid Sudoku solution exists for these clues.',
  onDecode: (inputVarsResults) => {
    const decoded = decodeSudokuSolution(lastInputSnapshot, inputVarsResults)
    if (!decoded) return null

    return decoded.map((row, rIdx) =>
      row.map((val, cIdx) => ({
        value: val,
        isGiven: lastInputSnapshot[rIdx][cIdx] !== 0
      }))
    )
  }
})

function switchInputMode(nextMode) {
  if (inputMode.value === nextMode) return
  textParseError.value = ''

  if (nextMode === 'text') {
    rawTextInput.value = cellsToFormattedText(cells.value)
    inputMode.value = 'text'
    return
  }

  const parsedMatrix = parseRawTextToMatrix(rawTextInput.value)
  if (!parsedMatrix) {
    textParseError.value = 'Expected exactly 81 cells (digits 1–9 or "_" / "0" for empty).'
    return
  }

  cells.value = gridToCells(parsedMatrix)
  inputMode.value = 'grid'
}

function setCellRef(el, idx) {
  if (el) cellRefs.value[idx] = el
}

function focusCell(idx) {
  const clamped = Math.max(0, Math.min(80, idx))
  selectedIndex.value = clamped
  cellRefs.value[clamped]?.focus()
}

function setCellValue(idx, digit) {
  if (idx < 0 || idx > 80) return
  cells.value[idx] = { value: digit, isGiven: digit !== null }
}

function handleCellKeydown(event, idx) {
  const { key } = event
  const row = Math.floor(idx / 9)
  const col = idx % 9

  if (key >= '1' && key <= '9') {
    event.preventDefault()
    setCellValue(idx, Number(key))
    return
  }

  if (key === 'Backspace' || key === 'Delete' || key === '0' || key === ' ') {
    event.preventDefault()
    setCellValue(idx, null)
    return
  }

  if (key === 'ArrowRight') {
    event.preventDefault()
    focusCell(row * 9 + ((col + 1) % 9))
  } else if (key === 'ArrowLeft') {
    event.preventDefault()
    focusCell(row * 9 + ((col + 8) % 9))
  } else if (key === 'ArrowDown') {
    event.preventDefault()
    focusCell(((row + 1) % 9) * 9 + col)
  } else if (key === 'ArrowUp') {
    event.preventDefault()
    focusCell(((row + 8) % 9) * 9 + col)
  }
}

function handlePadClick(digit) {
  setCellValue(selectedIndex.value, digit)
  cellRefs.value[selectedIndex.value]?.focus()
}

function loadDefaultPuzzle() {
  cells.value = gridToCells(DEFAULT_SUDOKU_GRID)
  rawTextInput.value = cellsToFormattedText(cells.value)
  textParseError.value = ''
  clearResult()
  if (inputMode.value === 'grid') focusCell(0)
}

function clearBoard() {
  cells.value = Array.from({ length: 81 }, () => ({ value: null, isGiven: false }))
  rawTextInput.value = cellsToFormattedText(cells.value)
  textParseError.value = ''
  clearResult()
  if (inputMode.value === 'grid') focusCell(0)
}

function handleSolveSudoku() {
  textParseError.value = ''
  let matrix

  if (inputMode.value === 'text') {
    matrix = parseRawTextToMatrix(rawTextInput.value)
    if (!matrix) {
      textParseError.value =
        'Invalid text format: expected 81 digits (1–9) or "_" / "0" placeholders.'
      return
    }
    cells.value = gridToCells(matrix)
  } else {
    matrix = Array.from({ length: 9 }, (_, r) =>
      Array.from({ length: 9 }, (_, c) => cells.value[r * 9 + c].value ?? 0)
    )
    rawTextInput.value = cellsToFormattedText(cells.value)
  }

  lastInputSnapshot = matrix
  runGeneratedCode(generateSudokuCode(matrix))
}

function isPeerCell(idx) {
  const sel = selectedIndex.value
  if (sel === null || sel === idx) return false

  const r1 = Math.floor(sel / 9)
  const c1 = sel % 9
  const r2 = Math.floor(idx / 9)
  const c2 = idx % 9

  return (
    r1 === r2 ||
    c1 === c2 ||
    (Math.floor(r1 / 3) === Math.floor(r2 / 3) && Math.floor(c1 / 3) === Math.floor(c2 / 3))
  )
}

function isSameNumber(idx) {
  const selVal = cells.value[selectedIndex.value]?.value
  return Boolean(selVal && idx !== selectedIndex.value && cells.value[idx]?.value === selVal)
}

onMounted(() => {
  selectedIndex.value = 0
})
</script>
<template>
  <div class="flex flex-col gap-5">
    <div class="flex flex-col gap-2">
      <div class="flex items-center gap-2" role="group" aria-label="Sudoku input format">
        <UButton
          label="Interactive Grid"
          size="xs"
          :color="inputMode === 'grid' ? 'primary' : 'neutral'"
          :variant="inputMode === 'grid' ? 'solid' : 'outline'"
          :disabled="isCalculating"
          @click="switchInputMode('grid')"
        />
        <UButton
          label="Text / 2D Array"
          size="xs"
          :color="inputMode === 'text' ? 'primary' : 'neutral'"
          :variant="inputMode === 'text' ? 'solid' : 'outline'"
          :disabled="isCalculating"
          @click="switchInputMode('text')"
        />
      </div>

      <p class="text-xs text-muted">
        {{
          inputMode === 'grid'
            ? 'Click a cell and type 1–9, use Arrow keys to navigate, Backspace/0 to clear.'
            : 'Paste a 9×9 array or plain text using 1–9 for clues and "_" or "0" for empty cells.'
        }}
      </p>
    </div>

    <div class="flex flex-wrap items-start gap-6">
      <div
        v-if="inputMode === 'grid'"
        class="grid grid-cols-9 border-2 border-accented bg-elevated/50 rounded-md overflow-hidden select-none"
        role="grid"
        aria-label="Sudoku input 9 by 9 grid"
      >
        <button
          v-for="(cell, idx) in cells"
          :key="idx"
          :ref="(el) => setCellRef(el, idx)"
          type="button"
          role="gridcell"
          :aria-selected="selectedIndex === idx"
          :class="[
            'size-[34px] sm:size-[42px] p-0 flex items-center justify-center font-mono text-base sm:text-lg outline-none transition-colors cursor-pointer',
            idx % 9 !== 8
              ? idx % 9 === 2 || idx % 9 === 5
                ? 'border-r-2 border-r-accented'
                : 'border-r border-r-default'
              : '',
            Math.floor(idx / 9) !== 8
              ? Math.floor(idx / 9) === 2 || Math.floor(idx / 9) === 5
                ? 'border-b-2 border-b-accented'
                : 'border-b border-b-default'
              : '',
            cell.isGiven ? 'font-bold text-highlighted' : 'text-toned',
            selectedIndex === idx
              ? 'bg-primary/20 ring-2 ring-inset ring-primary'
              : isSameNumber(idx)
                ? 'bg-primary/15'
                : isPeerCell(idx)
                  ? 'bg-muted/70'
                  : 'bg-elevated/40 hover:bg-muted/50'
          ]"
          @focus="selectedIndex = idx"
          @click="focusCell(idx)"
          @keydown="handleCellKeydown($event, idx)"
        >
          {{ cell.value ?? '' }}
        </button>
      </div>

      <div
        v-else
        class="w-[382px] max-w-full border border-default rounded-md bg-elevated/50 overflow-hidden flex flex-col"
      >
        <div class="px-3 py-2 font-mono text-xs text-muted bg-elevated/80 border-b border-default">
          Format: 81 tokens (<code>1–9</code> = clue, <code>_</code> or <code>0</code> = empty;
          brackets &amp; commas optional)
        </div>
        <UTextarea
          v-model="rawTextInput"
          :rows="12"
          :placeholder="TEXT_FORMAT_PLACEHOLDER"
          :disabled="isCalculating"
          spellcheck="false"
          variant="none"
          :ui="{ base: 'font-mono text-sm leading-relaxed p-3.5' }"
        />
      </div>

      <div class="flex flex-col gap-3 min-w-[196px]">
        <UButton
          v-if="isCalculating"
          label="Stop Solving"
          color="error"
          variant="solid"
          icon="i-lucide-square"
          block
          @click="stop"
        />
        <UButton
          v-else
          label="Solve Sudoku"
          color="primary"
          variant="solid"
          icon="i-lucide-play"
          block
          @click="handleSolveSudoku"
        />

        <template v-if="inputMode === 'grid'">
          <div class="mt-1 font-mono text-xs font-bold uppercase tracking-wider text-muted">
            Quick Input Pad
          </div>
          <div class="grid grid-cols-3 gap-1.5">
            <UButton
              v-for="n in 9"
              :key="n"
              :label="String(n)"
              color="neutral"
              variant="outline"
              size="sm"
              class="justify-center font-mono font-bold"
              :disabled="isCalculating"
              @click="handlePadClick(n)"
            />
            <UButton
              label="Clear Cell"
              color="neutral"
              variant="subtle"
              size="xs"
              icon="i-lucide-eraser"
              class="col-span-3 justify-center font-mono"
              :disabled="isCalculating"
              @click="handlePadClick(null)"
            />
          </div>
        </template>

        <div class="flex flex-col gap-1.5 mt-1 pt-3 border-t border-default">
          <UButton
            label="Load Default"
            color="neutral"
            variant="outline"
            size="xs"
            icon="i-lucide-rotate-ccw"
            block
            :disabled="isCalculating"
            @click="loadDefaultPuzzle"
          />
          <UButton
            label="Clear All"
            color="neutral"
            variant="ghost"
            size="xs"
            icon="i-lucide-trash-2"
            block
            :disabled="isCalculating"
            @click="clearBoard"
          />
        </div>
      </div>
    </div>

    <UAlert
      v-if="textParseError"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :description="textParseError"
    />

    <UAlert
      v-if="isCalculating"
      color="neutral"
      variant="subtle"
      icon="i-lucide-loader-circle"
      :ui="{ icon: 'animate-spin', description: 'font-mono text-xs italic' }"
      :description="progressMsg || 'Compiling Sudoku constraints and solving...'"
    />

    <UAlert
      v-else-if="solveStatus && solveStatus !== 'SAT'"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-x"
      :description="solveStatus"
    />

    <div v-if="solvedBoard" class="flex flex-col items-start gap-3.5 pt-5 border-t border-default">
      <div class="flex flex-wrap items-center gap-3">
        <span class="text-base font-bold text-highlighted">Solved Sudoku</span>
        <UBadge
          v-if="solveStats"
          :label="`${solveStats.duration} ms`"
          color="neutral"
          variant="subtle"
          size="sm"
          class="font-mono"
        />
      </div>

      <div
        class="grid grid-cols-9 border-2 border-accented bg-elevated/50 rounded-md overflow-hidden select-none"
        aria-label="Solved Sudoku 9 by 9 grid"
      >
        <template v-for="(row, rIdx) in solvedBoard" :key="rIdx">
          <div
            v-for="(cell, cIdx) in row"
            :key="`${rIdx}-${cIdx}`"
            :class="[
              'size-[34px] sm:size-[42px] flex items-center justify-center font-mono text-base sm:text-lg',
              cIdx !== 8
                ? cIdx === 2 || cIdx === 5
                  ? 'border-r-2 border-r-accented'
                  : 'border-r border-r-default'
                : '',
              rIdx !== 8
                ? rIdx === 2 || rIdx === 5
                  ? 'border-b-2 border-b-accented'
                  : 'border-b border-b-default'
                : '',
              cell.isGiven
                ? 'font-bold text-highlighted bg-elevated/40'
                : 'font-bold text-primary bg-primary/10'
            ]"
          >
            {{ cell.value }}
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
