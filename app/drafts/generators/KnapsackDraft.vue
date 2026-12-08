<script setup>
import { ref, computed } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import {
  createKnapsackItem,
  itemsToFormattedText,
  parseRawTextToItems,
  generateKnapsackCode,
  decodeKnapsackSolution
} from './knapsackCodec.js'

const emit = defineEmits(['copy-code'])

const DEFAULT_CAPACITY = 15
const MAX_RANDOM_WEIGHT = 15
const MAX_RANDOM_VALUE = 30

function createDefaultItems() {
  const weights = Array.of(4, 3, 7, 2, 5, 6)
  const values = Array.of(10, 7, 14, 4, 11, 12)

  return weights.map((weight, idx) => createKnapsackItem(weight, values[idx]))
}

const inputMode = ref('table')
const capacity = ref(DEFAULT_CAPACITY)
const items = ref(createDefaultItems())
const rawTextInput = ref(itemsToFormattedText(items.value))
const textParseError = ref('')

const selectedIds = ref(new Set())
let lastItemsSnapshot = Array.of()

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
  unsatMessage: 'UNSAT — No valid combination fits within the capacity.',
  onDecode: (inputVarsResults) => {
    const decoded = decodeKnapsackSolution(lastItemsSnapshot, inputVarsResults)
    if (!decoded) return null
    selectedIds.value = new Set(decoded.pickedItems.map((it) => it.id))
    return decoded
  }
})

const totalAvailableWeight = computed(() =>
  items.value.reduce((sum, item) => sum + (Number(item.weight) || 0), 0)
)

const totalAvailableValue = computed(() =>
  items.value.reduce((sum, item) => sum + (Number(item.value) || 0), 0)
)

function clearResultState() {
  selectedIds.value = new Set()
  textParseError.value = ''
  clearResult()
}

function switchInputMode(nextMode) {
  if (inputMode.value === nextMode) return
  textParseError.value = ''

  if (nextMode === 'text') {
    rawTextInput.value = itemsToFormattedText(items.value)
    inputMode.value = 'text'
    return
  }

  const parsed = parseRawTextToItems(rawTextInput.value)
  if (!parsed) {
    textParseError.value =
      'Expected array of objects like [{w: 3, v: 53, name: "item-123456"}, {w: 7, v: 41}].'
    return
  }

  items.value = parsed
  clearResultState()
  inputMode.value = 'table'
}

function addItem() {
  items.value.push(
    createKnapsackItem(
      Math.floor(Math.random() * MAX_RANDOM_WEIGHT) + 1,
      Math.floor(Math.random() * MAX_RANDOM_VALUE) + 1
    )
  )
  if (inputMode.value === 'text') {
    rawTextInput.value = itemsToFormattedText(items.value)
  }
  clearResultState()
}

function removeItem(id) {
  items.value = items.value.filter((item) => item.id !== id)
  clearResultState()
}

function handleSolveKnapsack() {
  clearResultState()

  if (inputMode.value === 'text') {
    const parsed = parseRawTextToItems(rawTextInput.value)
    if (!parsed) {
      textParseError.value =
        'Invalid format: expected [{w: 3, v: 53, name: "item-123456"}, {w: 7, v: 41}].'
      return
    }
    items.value = parsed
  } else {
    rawTextInput.value = itemsToFormattedText(items.value)
  }

  if (items.value.length === 0) return

  const capNum = Math.max(0, Math.floor(Number(capacity.value) || 0))
  capacity.value = capNum

  lastItemsSnapshot = items.value.map((item) => ({ ...item }))
  runGeneratedCode(generateKnapsackCode(capNum, lastItemsSnapshot))
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <UCard variant="subtle" :ui="{ body: 'p-0 sm:p-0' }">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-3.5">
            <div class="flex items-center gap-1.5" role="group" aria-label="Knapsack input format">
              <UButton
                label="Table"
                size="xs"
                :color="inputMode === 'table' ? 'primary' : 'neutral'"
                :variant="inputMode === 'table' ? 'solid' : 'outline'"
                :disabled="isCalculating"
                @click="switchInputMode('table')"
              />
              <UButton
                label="Text / Array"
                size="xs"
                :color="inputMode === 'text' ? 'primary' : 'neutral'"
                :variant="inputMode === 'text' ? 'solid' : 'outline'"
                :disabled="isCalculating"
                @click="switchInputMode('text')"
              />
            </div>

            <label class="flex items-center gap-2 font-mono text-xs font-semibold text-highlighted">
              <span class="whitespace-nowrap">Max Capacity</span>
              <UInput
                v-model.number="capacity"
                type="text"
                inputmode="numeric"
                size="xs"
                class="w-20"
                :ui="{ base: 'font-mono font-bold' }"
                :disabled="isCalculating"
              />
            </label>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <UButton
              label="Add random item"
              color="neutral"
              variant="outline"
              size="xs"
              icon="i-lucide-plus"
              class="font-mono"
              :disabled="isCalculating"
              @click="addItem"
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
              label="Maximize Value"
              color="primary"
              variant="solid"
              size="xs"
              icon="i-lucide-play"
              :disabled="inputMode === 'table' && items.length === 0"
              @click="handleSolveKnapsack"
            />
          </div>
        </div>
      </template>

      <div
        class="flex flex-wrap items-center gap-2 px-4 py-2 bg-elevated/80 font-mono text-xs text-muted"
      >
        <span>
          <strong class="text-highlighted">{{ items.length }}</strong> items
        </span>
        <span class="text-dimmed">·</span>
        <span>
          Weight sum: <strong class="text-highlighted">{{ totalAvailableWeight }}</strong>
        </span>
        <span class="text-dimmed">·</span>
        <span>
          Value sum: <strong class="text-highlighted">{{ totalAvailableValue }}</strong>
        </span>
      </div>
    </UCard>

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
      :description="progressMsg || 'Running binary search optimization...'"
    />

    <UAlert
      v-else-if="solveStatus && solveStatus !== 'SAT'"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-x"
      :description="solveStatus"
    />

    <UCard v-if="solutionResult" variant="subtle" class="border-l-4 border-l-success">
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2.5">
            <UBadge label="OPTIMAL" color="success" variant="subtle" size="sm" />
            <span class="text-sm text-highlighted">
              Max Value: <strong>{{ solutionResult.maxValue }}</strong>
            </span>
            <span class="text-xs text-muted font-mono">
              (Weight: <strong class="text-highlighted">{{ solutionResult.totalWeight }}</strong> /
              {{ capacity }})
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

        <div v-if="solutionResult.pickedItems.length > 0" class="flex flex-col gap-2.5">
          <div class="flex flex-col gap-1.5">
            <div
              v-for="picked in solutionResult.pickedItems"
              :key="picked.id"
              class="flex flex-wrap items-center gap-2 px-2.5 py-1.5 font-mono text-xs bg-elevated/60 border border-default rounded-md"
            >
              <code class="font-bold text-primary">{{ picked.varName }}</code>
              <span class="font-semibold text-highlighted">{{ picked.name }}</span>
              <span class="text-muted">
                — weight: <strong class="text-highlighted">{{ picked.weight }}</strong>, value:
                <strong class="text-highlighted">{{ picked.value }}</strong>
              </span>
            </div>
          </div>

          <div
            class="flex flex-col gap-1 pt-2.5 border-t border-default font-mono text-xs text-muted"
          >
            <div>
              <strong class="text-toned">Weight:</strong>
              {{ solutionResult.totalWeight }} =
              <span class="text-highlighted">
                {{ solutionResult.pickedItems.map((it) => it.weight).join(' + ') }}
              </span>
            </div>
            <div>
              <strong class="text-toned">Value:</strong>
              {{ solutionResult.maxValue }} =
              <span class="text-highlighted">
                {{ solutionResult.pickedItems.map((it) => it.value).join(' + ') }}
              </span>
            </div>
          </div>
        </div>

        <p v-else class="font-mono text-xs text-muted">
          No items fit within capacity {{ capacity }} (optimal value = 0).
        </p>
      </div>
    </UCard>

    <div
      v-if="inputMode === 'table'"
      class="border border-default rounded-md bg-elevated/50 overflow-x-auto"
    >
      <table class="w-full border-collapse font-mono text-xs">
        <thead>
          <tr
            class="bg-elevated/80 border-b border-default text-left text-muted uppercase tracking-wider"
          >
            <th class="w-12 px-3 py-2 font-semibold">Var</th>
            <th class="min-w-[130px] px-3 py-2 font-semibold">Name</th>
            <th class="w-24 px-3 py-2 font-semibold">Weight</th>
            <th class="w-24 px-3 py-2 font-semibold">Value</th>
            <th class="w-10 px-2 py-2" />
          </tr>
        </thead>
        <tbody class="divide-y divide-default">
          <tr v-if="items.length === 0">
            <td colspan="5" class="px-3 py-5 text-center text-muted">
              No items in the list. Click
              <strong class="text-highlighted">+ Add random item</strong> to add one.
            </td>
          </tr>
          <tr
            v-for="(item, idx) in items"
            :key="item.id"
            :class="selectedIds.has(item.id) ? 'bg-primary/15' : 'hover:bg-elevated/60'"
          >
            <td class="px-3 py-1.5 font-bold text-primary">
              <code>x{{ idx + 1 }}</code>
            </td>
            <td class="px-3 py-1.5">
              <UInput
                v-model="item.name"
                type="text"
                size="xs"
                :placeholder="`Item ${idx + 1}`"
                :disabled="isCalculating"
                :ui="{ base: 'font-mono' }"
              />
            </td>
            <td class="px-3 py-1.5">
              <UInput
                v-model.number="item.weight"
                type="text"
                inputmode="numeric"
                size="xs"
                :disabled="isCalculating"
                :ui="{ base: 'font-mono' }"
              />
            </td>
            <td class="px-3 py-1.5">
              <UInput
                v-model.number="item.value"
                type="text"
                inputmode="numeric"
                size="xs"
                :disabled="isCalculating"
                :ui="{ base: 'font-mono' }"
              />
            </td>
            <td class="px-2 py-1.5 text-right">
              <UButton
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                size="xs"
                title="Remove item"
                :disabled="isCalculating"
                @click="removeItem(item.id)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div
      v-else
      class="border border-default rounded-md bg-elevated/50 overflow-hidden flex flex-col"
    >
      <div class="px-3.5 py-2 font-mono text-xs text-muted bg-elevated/80 border-b border-default">
        Format: <code>[{w: 3, v: 53, name: "Item 1"}, {w: 7, v: 41}, ...]</code> (<code>name</code>
        is optional)
      </div>
      <UTextarea
        v-model="rawTextInput"
        :rows="10"
        placeholder='[&#10;  {w: 3, v: 53, name: "Item 1"},&#10;  {w: 7, v: 41}&#10;]'
        :disabled="isCalculating"
        spellcheck="false"
        variant="none"
        :ui="{ base: 'font-mono text-sm leading-relaxed p-3.5' }"
      />
    </div>
  </div>
</template>
