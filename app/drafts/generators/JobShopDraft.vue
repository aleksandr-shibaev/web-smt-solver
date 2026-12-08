<script setup>
import { ref, computed } from 'vue'
import { useDraftSolver } from '../useDraftSolver.js'
import { parseJobShopText, generateJobShopCode, decodeJobShopSolution } from './jobShopCodec.js'

const emit = defineEmits(['copy-code'])

const JOB_COLORS = Array.of(
  { bg: 'rgba(56, 189, 248, 0.2)', border: '#38bdf8', text: '#e0f2fe' },
  { bg: 'rgba(74, 222, 128, 0.2)', border: '#4ade80', text: '#dcfce7' },
  { bg: 'rgba(251, 191, 36, 0.2)', border: '#fbbf24', text: '#fef3c7' },
  { bg: 'rgba(192, 132, 252, 0.2)', border: '#c084fc', text: '#f3e8ff' },
  { bg: 'rgba(251, 113, 133, 0.2)', border: '#fb7185', text: '#ffe4e6' },
  { bg: 'rgba(45, 212, 191, 0.2)', border: '#2dd4bf', text: '#ccfbf1' }
)

const PRESETS = Array.of(
  {
    label: '3 Jobs × 3 Machines (Classic Example, optimal = 12)',
    scheduleText: [
      'j0: (m0 4) (m1 2) (m2 2)',
      'j1: (m0 2) (m2 1) (m1 5)',
      'j2: (m1 5) (m2 2)'
    ].join('\n')
  },
  {
    label: '4 Jobs × 3 Machines (Production Line, optimal = 13)',
    scheduleText: [
      'Job1: (M0 3) (M1 4) (M2 2)',
      'Job2: (M1 3) (M0 2) (M2 4)',
      'Job3: (M2 3) (M1 2) (M0 3)',
      'Job4: (M0 2) (M2 3) (M1 2)'
    ].join('\n')
  },
  {
    label: 'CI/CD Pipeline (Build → Test → Deploy, optimal = 12)',
    scheduleText: [
      'ServiceA: (Build 3) (Test 2) (Deploy 1)',
      'ServiceB: (Build 2) (Test 4) (Deploy 2)',
      'ServiceC: (Build 4) (Test 1) (Deploy 2)'
    ].join('\n')
  },
  {
    label: '6 Jobs × 6 Machines (36 Operations)',
    scheduleText: [
      'Job1: (M0 3) (M1 6) (M2 5) (M3 7) (M4 4) (M5 6)',
      'Job2: (M1 5) (M2 4) (M4 6) (M0 4) (M5 5) (M3 3)',
      'Job3: (M2 6) (M3 5) (M5 4) (M1 6) (M0 5) (M4 3)',
      'Job4: (M3 4) (M0 6) (M1 5) (M5 7) (M2 4) (M4 5)',
      'Job5: (M4 7) (M5 4) (M0 5) (M2 6) (M3 4) (M1 5)',
      'Job6: (M5 5) (M4 6) (M3 4) (M1 5) (M0 6) (M2 4)'
    ].join('\n')
  }
)

const scheduleInput = ref(PRESETS.at(0).scheduleText)
const validationError = ref('')

let lastJobsSnapshot = Array.of()
let lastMachinesSnapshot = Array.of()

const parsedPreview = computed(() => parseJobShopText(scheduleInput.value))

const totalOperationsCount = computed(() =>
  parsedPreview.value.jobs.reduce((sum, job) => sum + job.ops.length, 0)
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
  unsatMessage: 'UNSAT — No valid schedule found.',
  onDecode: (inputVarsResults) =>
    decodeJobShopSolution(lastJobsSnapshot, lastMachinesSnapshot, inputVarsResults)
})

const timeTicks = computed(() => {
  if (!solutionResult.value) return Array.of()
  const maxT = solutionResult.value.makespan
  return Array.from({ length: maxT + 1 }, (_, i) => i)
})

function getJobColor(jobIdx) {
  return JOB_COLORS[jobIdx % JOB_COLORS.length]
}

function clearState() {
  validationError.value = ''
  clearResult()
}

function applyPreset(preset) {
  scheduleInput.value = preset.scheduleText
  clearState()
}

function handleSolveJobShop() {
  clearState()

  const { jobs, machines, totalDuration, error } = parseJobShopText(scheduleInput.value)
  if (error) {
    validationError.value = error
    return
  }

  lastJobsSnapshot = jobs
  lastMachinesSnapshot = machines

  runGeneratedCode(generateJobShopCode(jobs, totalDuration))
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-toned">
      Schedule sequences of operations across shared machines to minimize total completion time
      (<strong class="text-highlighted">Makespan</strong>). Format per line:
      <code>jobName: (machine duration) ...</code>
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
              <strong class="text-highlighted">{{ parsedPreview.jobs.length }}</strong> jobs
            </span>
            <span class="text-dimmed">·</span>
            <span>
              <strong class="text-highlighted">{{ parsedPreview.machines.length }}</strong> machines
            </span>
            <span class="text-dimmed">·</span>
            <span>
              <strong class="text-highlighted">{{ totalOperationsCount }}</strong> operations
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
            label="Optimize Schedule"
            color="primary"
            variant="solid"
            size="xs"
            icon="i-lucide-play"
            @click="handleSolveJobShop"
          />
        </div>
      </template>

      <UTextarea
        v-model="scheduleInput"
        :rows="5"
        placeholder="j0: (m0 4) (m1 2) (m2 2)&#10;j1: (m0 2) (m2 1) (m1 5)"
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
      :description="progressMsg || 'Searching for minimum makespan schedule...'"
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
              Min Makespan: <strong>{{ solutionResult.makespan }}</strong> time units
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

        <div
          class="flex flex-col gap-2 py-3 pr-5 pl-3.5 bg-elevated/60 border border-default rounded-md overflow-x-auto"
        >
          <div class="flex items-center gap-2.5 min-w-[440px]">
            <div class="w-18 shrink-0 font-mono text-xs font-bold text-muted">Machine</div>
            <div class="relative flex-1 h-4">
              <span
                v-for="t in timeTicks"
                :key="t"
                class="absolute -translate-x-1/2 font-mono text-[11px] text-dimmed"
                :style="{ left: `${(t / solutionResult.makespan) * 100}%` }"
              >
                {{ t }}
              </span>
            </div>
          </div>

          <div
            v-for="mRow in solutionResult.machines"
            :key="mRow.name"
            class="flex items-center gap-2.5 min-w-[440px]"
          >
            <div class="w-18 shrink-0 font-mono text-xs font-bold text-highlighted truncate">
              {{ mRow.name }}
            </div>

            <div class="relative flex-1 h-9 bg-muted/60 border border-default rounded-xs">
              <div
                v-for="t in timeTicks"
                :key="`grid-${t}`"
                class="absolute inset-y-0 w-px bg-border pointer-events-none"
                :style="{ left: `${(t / solutionResult.makespan) * 100}%` }"
              />

              <div
                v-for="task in mRow.tasks"
                :key="task.id"
                class="absolute inset-y-0.5 border-[1.5px] rounded-xs flex flex-col items-center justify-center leading-tight px-1 overflow-hidden font-mono text-[11px] font-bold whitespace-nowrap"
                :title="`${task.jobName} (step ${task.stepNumber}): ${task.start} → ${task.end}`"
                :style="{
                  left: `${(task.start / solutionResult.makespan) * 100}%`,
                  width: `${(task.duration / solutionResult.makespan) * 100}%`,
                  backgroundColor: getJobColor(task.jobIndex).bg,
                  borderColor: getJobColor(task.jobIndex).border,
                  color: getJobColor(task.jobIndex).text
                }"
              >
                <span class="truncate">{{ task.jobName }}</span>
                <span class="font-medium text-[10px] opacity-90"
                  >[{{ task.start }}..{{ task.end }}]</span
                >
              </div>
            </div>
          </div>
        </div>
      </div>
    </UCard>
  </div>
</template>
