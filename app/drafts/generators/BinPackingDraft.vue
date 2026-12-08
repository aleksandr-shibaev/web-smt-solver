<script setup>
import { ref, computed } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import {
  parseBinPackingItems,
  generateBinPackingCode,
  decodeBinPackingSolution
} from './binPackingCodec.js'

const emit = defineEmits(['copy-code'])

const ITEM_COLORS = Array.of(
  { bg: 'rgba(56, 189, 248, 0.2)', border: '#38bdf8', text: '#e0f2fe' },
  { bg: 'rgba(74, 222, 128, 0.2)', border: '#4ade80', text: '#dcfce7' },
  { bg: 'rgba(251, 191, 36, 0.2)', border: '#fbbf24', text: '#fef3c7' },
  { bg: 'rgba(192, 132, 252, 0.2)', border: '#c084fc', text: '#f3e8ff' },
  { bg: 'rgba(251, 113, 133, 0.2)', border: '#fb7185', text: '#ffe4e6' },
  { bg: 'rgba(45, 212, 191, 0.2)', border: '#2dd4bf', text: '#ccfbf1' },
  { bg: 'rgba(244, 114, 182, 0.2)', border: '#f472b6', text: '#fce7f3' },
  { bg: 'rgba(251, 146, 60, 0.2)', border: '#fb923c', text: '#ffedd5' }
)

const PRESETS = Array.of(
  {
    label: 'Cloud Pod Allocation (16 GB RAM nodes, optimal = 3 servers)',
    capacity: '16',
    itemsText: [
      'Service-1: 4',
      'Service-2: 3',
      'Service-3: 8',
      'Service-4: 5',
      'Service-5: 7',
      'Service-6: 2',
      'Service-7: 6',
      'Service-8: 4'
    ].join('\n')
  },
  {
    label: 'Classic 1D Bin Packing (Capacity = 10, optimal = 4 bins)',
    capacity: '10',
    itemsText: '[4, 8, 5, 1, 7, 6, 1, 4, 2, 2]'
  },
  {
    label: 'Pipe Cutting Stock (600 cm stock bars, optimal = 3 bars)',
    capacity: '600',
    itemsText: [
      'Beam-A: 250',
      'Beam-B: 210',
      'Beam-C: 190',
      'Brace-1: 180',
      'Brace-2: 170',
      'Brace-3: 150',
      'Strut-1: 140',
      'Strut-2: 120',
      'Strut-3: 110'
    ].join('\n')
  }
)

const capacityInput = ref(PRESETS.at(0).capacity)
const itemsInput = ref(PRESETS.at(0).itemsText)
const validationError = ref('')

let lastCapacitySnapshot = 16
let lastItemsSnapshot = Array.of()

const parsedPreview = computed(() => parseBinPackingItems(itemsInput.value))

const totalItemsSize = computed(() =>
  parsedPreview.value.items.reduce((sum, it) => sum + it.size, 0)
)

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
  unsatMessage: 'UNSAT — Items cannot fit into the given bin capacity.',
  onDecode: (inputVarsResults) =>
    decodeBinPackingSolution(lastCapacitySnapshot, lastItemsSnapshot, inputVarsResults)
})

function getItemColor(idx) {
  return ITEM_COLORS[idx % ITEM_COLORS.length]
}

function clearState() {
  validationError.value = ''
  clearResult()
}

function applyPreset(preset) {
  capacityInput.value = preset.capacity
  itemsInput.value = preset.itemsText
  clearState()
}

function handleSolvePacking() {
  clearState()

  const trimmedCap = String(capacityInput.value ?? '').trim()
  if (!/^\d+$/.test(trimmedCap) || Number(trimmedCap) <= 0) {
    validationError.value = 'Bin capacity must be a positive integer.'
    return
  }

  const cap = Number(trimmedCap)
  const { items, error } = parseBinPackingItems(itemsInput.value)
  if (error) {
    validationError.value = error
    return
  }

  if (items.length > 14) {
    validationError.value = 'Please use at most 14 items to keep SAT bin-packing fast.'
    return
  }

  const oversized = items.find((it) => it.size > cap)
  if (oversized) {
    validationError.value = `"${oversized.name}" (size ${oversized.size}) exceeds bin capacity (${cap}).`
    return
  }

  lastCapacitySnapshot = cap
  lastItemsSnapshot = items

  runGeneratedCode(generateBinPackingCode(cap, items))
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-toned">
      Pack items or cloud containers of varying sizes into the
      <strong class="text-highlighted">minimum number of bins/servers</strong> of fixed capacity.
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
          <div class="flex flex-wrap items-center gap-3.5">
            <label class="flex items-center gap-2 font-mono text-xs font-semibold text-highlighted">
              <span>Bin / Server Capacity:</span>
              <UInput
                v-model="capacityInput"
                type="text"
                inputmode="numeric"
                size="xs"
                class="w-20"
                :ui="{ base: 'font-mono font-bold' }"
                :disabled="isCalculating"
              />
            </label>

            <div class="flex items-center gap-2 font-mono text-xs text-muted">
              <span>
                <strong class="text-highlighted">{{ parsedPreview.items.length }}</strong> items
              </span>
              <span class="text-dimmed">·</span>
              <span>
                Total size: <strong class="text-highlighted">{{ totalItemsSize }}</strong>
              </span>
            </div>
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
            label="Minimize Bins"
            color="primary"
            variant="solid"
            size="xs"
            icon="i-lucide-play"
            @click="handleSolvePacking"
          />
        </div>
      </template>

      <div class="flex flex-col">
        <div
          class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-elevated/80 border-b border-default font-mono text-xs"
        >
          <span class="font-semibold text-toned">Items List</span>
          <span class="text-muted">Format: "ServiceName: 4" per line, or "[4, 8, 5, 1]"</span>
        </div>

        <UTextarea
          v-model="itemsInput"
          :rows="6"
          placeholder="API-Gateway: 4&#10;Auth-Service: 3&#10;Postgres: 8"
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
      :description="progressMsg || 'Searching for minimum number of bins...'"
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
              Minimum Bins Used: <strong>{{ solutionResult.binsCount }}</strong>
            </span>
            <span class="text-xs text-muted font-mono">
              (avg utilization:
              <strong class="text-highlighted">{{ solutionResult.totalUtilizationPct }}%</strong>)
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

        <div class="flex flex-col gap-2.5">
          <div
            v-for="bin in solutionResult.bins"
            :key="bin.binIndex"
            class="flex flex-col gap-1.5 p-2.5 bg-elevated/60 border border-default rounded-md"
          >
            <div class="flex items-center justify-between font-mono text-xs">
              <span class="font-bold text-highlighted">Bin #{{ bin.binIndex }}</span>
              <span class="text-muted">
                {{ bin.usedLoad }} / {{ solutionResult.capacity }} ({{ bin.utilizationPct }}%)
              </span>
            </div>

            <div
              class="flex w-full h-7 bg-muted/60 border border-default rounded-xs overflow-hidden"
            >
              <div
                v-for="it in bin.items"
                :key="it.id"
                class="flex items-center justify-center gap-1 px-1.5 border-r last:border-r-0 font-mono text-[11px] font-bold overflow-hidden whitespace-nowrap"
                :title="`${it.name}: ${it.size}`"
                :style="{
                  width: `${(it.size / solutionResult.capacity) * 100}%`,
                  backgroundColor: getItemColor(it.itemIndex).bg,
                  borderColor: getItemColor(it.itemIndex).border,
                  color: getItemColor(it.itemIndex).text
                }"
              >
                <span class="truncate">{{ it.name }}</span>
                <span class="font-normal opacity-90">({{ it.size }})</span>
              </div>

              <div
                v-if="bin.freeSpace > 0"
                class="flex items-center justify-center font-mono text-[10px] text-dimmed overflow-hidden whitespace-nowrap"
                :style="{ width: `${(bin.freeSpace / solutionResult.capacity) * 100}%` }"
                :title="`Free space: ${bin.freeSpace}`"
              >
                free: {{ bin.freeSpace }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </UCard>
  </div>
</template>
