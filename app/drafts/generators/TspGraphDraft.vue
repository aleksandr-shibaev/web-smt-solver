<script setup>
import { ref, computed } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import { useSvgCanvas } from '../useSvgCanvas.js'
import TspResultCard from './TspResultCard.vue'
import { generateTspEdgesCode, decodeTspEdgesSolution } from './tspEdgesCodec.js'

const emit = defineEmits(['copy-code'])

const SVG_WIDTH = 560
const SVG_HEIGHT = 320
const NODE_RADIUS = 17

const PRESETS = Array.of(
  {
    label: '5 Cities (Pentagon)',
    nodes: Array.of(
      { id: 'v1', x: 280, y: 48 },
      { id: 'v2', x: 455, y: 145 },
      { id: 'v3', x: 390, y: 272 },
      { id: 'v4', x: 170, y: 272 },
      { id: 'v5', x: 105, y: 145 }
    )
  },
  {
    label: '6 Cities (Clustered)',
    nodes: Array.of(
      { id: 'v1', x: 110, y: 80 },
      { id: 'v2', x: 190, y: 65 },
      { id: 'v3', x: 145, y: 235 },
      { id: 'v4', x: 410, y: 75 },
      { id: 'v5', x: 465, y: 195 },
      { id: 'v6', x: 365, y: 255 }
    )
  }
)

const initialPreset = PRESETS.at(0)
const nodes = ref(initialPreset.nodes.map((n) => ({ ...n })))
const validationError = ref('')

let nextNodeCounter = initialPreset.nodes.length + 1
let lastVerticesSnapshot = Array.of()
let lastWeightsSnapshot = {}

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
  unsatMessage: 'UNSAT — No Hamiltonian tour found.',
  onDecode: (inputVarsResults) =>
    decodeTspEdgesSolution(lastVerticesSnapshot, lastWeightsSnapshot, inputVarsResults)
})

const {
  svgRef,
  startDrag: startNodeDrag,
  handlePointerMove: handleSvgPointerMove,
  stopDrag: stopNodeDrag,
  handleSvgClick
} = useSvgCanvas({
  width: SVG_WIDTH,
  height: SVG_HEIGHT,
  padding: 24,
  isLocked: () => isCalculating.value,
  onCanvasClick: (pt) => {
    if (nodes.value.length >= 10) {
      validationError.value =
        'Maximum 10 cities on the interactive canvas to keep SAT solving fast.'
      return
    }
    nodes.value.push({
      id: `v${nextNodeCounter++}`,
      x: pt.x,
      y: pt.y
    })
    markGraphModified()
  },
  onNodeMove: (idx, pt) => {
    nodes.value[idx].x = pt.x
    nodes.value[idx].y = pt.y
    markGraphModified()
  }
})

const allEdges = computed(() => {
  const list = Array.of()
  const arr = nodes.value
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      const dx = arr[i].x - arr[j].x
      const dy = arr[i].y - arr[j].y
      const dist = Math.max(1, Math.round(Math.hypot(dx, dy) / 10))
      list.push({
        u: arr[i].id,
        v: arr[j].id,
        x1: arr[i].x,
        y1: arr[i].y,
        x2: arr[j].x,
        y2: arr[j].y,
        mx: (arr[i].x + arr[j].x) / 2,
        my: (arr[i].y + arr[j].y) / 2,
        weight: dist
      })
    }
  }
  return list
})

const tourSegments = computed(() => {
  if (!solutionResult.value) return Array.of()
  const nodeMap = Object.fromEntries(nodes.value.map((n) => [n.id, n]))
  const segs = Array.of()

  for (const step of solutionResult.value.steps) {
    const a = nodeMap[step.from]
    const b = nodeMap[step.to]
    if (!a || !b) return Array.of()

    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    const liveWeight = Math.max(1, Math.round(len / 10))

    segs.push({
      key: `${step.from}->${step.to}`,
      from: step.from,
      to: step.to,
      weight: isOutdated.value ? String(liveWeight) : step.weight,
      x1: a.x + ux * (NODE_RADIUS + 2),
      y1: a.y + uy * (NODE_RADIUS + 2),
      x2: b.x - ux * (NODE_RADIUS + 6),
      y2: b.y - uy * (NODE_RADIUS + 6),
      mx: (a.x + b.x) / 2,
      my: (a.y + b.y) / 2
    })
  }
  return segs
})

const currentTourCost = computed(() => {
  if (!solutionResult.value) return '0'
  if (!isOutdated.value) return solutionResult.value.minCost
  return String(tourSegments.value.reduce((sum, seg) => sum + Number(seg.weight), 0))
})

function resetAll() {
  validationError.value = ''
  clearResult()
}

function markGraphModified() {
  validationError.value = ''
  if (solutionResult.value) {
    const existingIds = new Set(nodes.value.map((n) => n.id))
    const stillValid = solutionResult.value.path.every((id) => existingIds.has(id))
    if (!stillValid) {
      clearResult()
    } else {
      markOutdated()
    }
  }
}

function applyPreset(preset) {
  nodes.value = preset.nodes.map((n) => ({ ...n }))
  nextNodeCounter = nodes.value.length + 1
  resetAll()
}

function removeNode(idx) {
  if (isCalculating.value) return
  nodes.value.splice(idx, 1)
  markGraphModified()
}

function handleSolveGraph() {
  resetAll()
  if (nodes.value.length < 3) {
    validationError.value = 'Place at least 3 cities on the canvas.'
    return
  }

  const directedArcs = Array.of()
  for (const edge of allEdges.value) {
    const w = BigInt(edge.weight)
    directedArcs.push({ u: edge.u, v: edge.v, weight: w })
    directedArcs.push({ u: edge.v, v: edge.u, weight: w })
  }

  try {
    const generated = generateTspEdgesCode(directedArcs)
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
      <strong class="text-highlighted">Click</strong> empty space to add a city,
      <strong class="text-highlighted">drag</strong> cities to move them (edge weights update
      automatically), or <strong class="text-highlighted">double-click</strong> a city to remove it.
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
              <strong class="text-highlighted">{{ nodes.length }}</strong> cities
            </span>
            <span class="text-dimmed">·</span>
            <span>
              <strong class="text-highlighted">{{ allEdges.length }}</strong> undirected edges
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
            :disabled="nodes.length < 3"
            @click="handleSolveGraph"
          />
        </div>
      </template>

      <svg
        ref="svgRef"
        :viewBox="`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`"
        class="w-full h-auto block bg-slate-100/70 dark:bg-slate-950/60 cursor-crosshair select-none touch-none"
        @click="handleSvgClick"
        @pointermove="handleSvgPointerMove"
        @pointerup="stopNodeDrag"
        @pointerleave="stopNodeDrag"
      >
        <defs>
          <marker
            id="tsp-arrow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path
              d="M 0 1.5 L 9 5 L 0 8.5 z"
              :class="isOutdated ? 'fill-amber-400' : 'fill-lime-500 dark:fill-lime-400'"
            />
          </marker>
        </defs>

        <!-- All background edges -->
        <g v-if="!solutionResult">
          <template v-for="edge in allEdges" :key="`${edge.u}-${edge.v}`">
            <line
              :x1="edge.x1"
              :y1="edge.y1"
              :x2="edge.x2"
              :y2="edge.y2"
              class="stroke-slate-300 dark:stroke-slate-700 stroke-[1.25]"
            />
            <text
              :x="edge.mx"
              :y="edge.my - 3"
              class="font-mono text-[10px] fill-slate-500 dark:fill-slate-400 [text-anchor:middle] pointer-events-none"
            >
              {{ edge.weight }}
            </text>
          </template>
        </g>

        <!-- Faint edges + highlighted tour -->
        <g v-else>
          <line
            v-for="edge in allEdges"
            :key="`faint-${edge.u}-${edge.v}`"
            :x1="edge.x1"
            :y1="edge.y1"
            :x2="edge.x2"
            :y2="edge.y2"
            class="stroke-slate-300/70 dark:stroke-slate-800 stroke-1 [stroke-dasharray:3_3]"
          />

          <template v-for="seg in tourSegments" :key="seg.key">
            <line
              :x1="seg.x1"
              :y1="seg.y1"
              :x2="seg.x2"
              :y2="seg.y2"
              :class="[
                'stroke-[2.5]',
                isOutdated
                  ? 'stroke-amber-400 [stroke-dasharray:5_3]'
                  : 'stroke-lime-500 dark:stroke-lime-400'
              ]"
              marker-end="url(#tsp-arrow)"
            />
            <rect
              :x="seg.mx - 12"
              :y="seg.my - 9"
              width="24"
              height="16"
              rx="3"
              :class="[
                'stroke-1',
                isOutdated
                  ? 'fill-amber-950/90 stroke-amber-400/60'
                  : 'fill-slate-900/95 stroke-lime-400/60'
              ]"
            />
            <text
              :x="seg.mx"
              :y="seg.my + 3"
              :class="[
                'font-mono text-[10px] font-bold [text-anchor:middle] pointer-events-none',
                isOutdated ? 'fill-amber-300' : 'fill-lime-300'
              ]"
            >
              {{ seg.weight }}
            </text>
          </template>
        </g>

        <!-- City nodes -->
        <g
          v-for="(node, idx) in nodes"
          :key="node.id"
          class="cursor-grab active:cursor-grabbing"
          @pointerdown.stop="startNodeDrag(idx)"
          @dblclick.stop="removeNode(idx)"
        >
          <circle
            :cx="node.x"
            :cy="node.y"
            :r="NODE_RADIUS"
            :class="
              idx === 0
                ? 'fill-lime-100 dark:fill-lime-950 stroke-lime-500 dark:stroke-lime-400 stroke-[2.5]'
                : 'fill-white dark:fill-slate-800 stroke-slate-400 dark:stroke-slate-600 stroke-2'
            "
          />
          <text
            :x="node.x"
            :y="node.y + 4"
            class="font-mono text-[11px] font-bold fill-slate-900 dark:fill-slate-100 [text-anchor:middle] pointer-events-none"
          >
            {{ node.id }}
          </text>
        </g>
      </svg>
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

    <TspResultCard
      v-if="solutionResult"
      :solution="solutionResult"
      :stats="solveStats"
      :is-outdated="isOutdated"
      :live-cost="currentTourCost"
      :live-steps="tourSegments"
      :show-steps="false"
    />
  </div>
</template>
