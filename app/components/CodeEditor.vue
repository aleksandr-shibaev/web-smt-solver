<script setup>
import { useCodeHighlighter } from '../composables/useCodeHighlighter.js'
import { useEprotoSolver } from '../composables/useEprotoSolver.js'
import { SOLVER_TYPES } from '../../shared/domain/solverTypes.js'
import ConvertModal from './ConvertModal.vue'

const isConvertOpen = ref(false)

const props = defineProps({
  code: { type: String, required: true },
  fileName: { type: String, default: 'playground.eproto' },
  expanded: { type: Boolean, default: false }
})

const emit = defineEmits(['update:code', 'solved', 'solving'])

const sourceCode = computed({
  get: () => props.code,
  set: (val) => emit('update:code', val)
})

const numbersColumn = ref(null)
const preRef = ref(null)
const textareaRef = ref(null)

const totalLines = computed(() => (sourceCode.value ?? '').split('\n').length || 1)

const { highlightedCode } = useCodeHighlighter(sourceCode)

const { isCalculating, progressMsg, solve, stop } = useEprotoSolver({
  onStart: () => emit('solving'),
  onFinish: (payload) => emit('solved', payload)
})

const solverItems = [
  {
    shortLabel: 'Kissat (WASM)',
    label: 'Kissat (WASM)',
    description: 'converts to .eproto and solves with kissat',
    value: SOLVER_TYPES.KISSAT
  },
  {
    shortLabel: 'cvc5 (WASM)',
    label: 'cvc5 (WASM)',
    description: 'QF_BV, custom WASM trimmed build cvc5',
    value: SOLVER_TYPES.CVC5
  },
  {
    shortLabel: 'JS Interval',
    label: 'Built-in JS Solver',
    description: 'Interval arithmetic based solver',
    value: SOLVER_TYPES.BUILTIN
  }
]

const selectedSolver = ref(SOLVER_TYPES.KISSAT)

const currentSolverLabel = computed(() => {
  return (
    solverItems.find((item) => item.value === selectedSolver.value)?.shortLabel || 'Select solver'
  )
})

const handleSolve = () => {
  solve(sourceCode.value, { solverType: selectedSolver.value })
}

const handleStop = () => stop()

const syncScroll = () => {
  const textarea = textareaRef.value
  if (!textarea) return

  if (preRef.value) {
    preRef.value.scrollTop = textarea.scrollTop
    preRef.value.scrollLeft = textarea.scrollLeft
  }
  if (numbersColumn.value) {
    numbersColumn.value.scrollTop = textarea.scrollTop
  }
}

const handleInput = () => {
  nextTick(syncScroll)
}

watch(sourceCode, () => {
  nextTick(() => {
    if (textareaRef.value && textareaRef.value.scrollTop === 0) {
      syncScroll()
    }
  })
})

watch(highlightedCode, () => {
  nextTick(syncScroll)
})
</script>

<template>
  <div
    id="editor"
    :class="['flex flex-col bg-elevated/50', expanded ? 'lg:flex-1 lg:min-h-0' : '']"
  >
    <div
      class="sticky top-0 z-10 h-16 px-4 bg-default/75 backdrop-blur border-b border-default flex items-center justify-end gap-2 shrink-0 overflow-hidden"
    >
      <span
        v-if="fileName"
        class="font-mono text-xs font-semibold text-toned truncate min-w-0 mr-auto"
      >
        {{ fileName }}
      </span>

      <div class="flex items-center justify-end gap-2 min-w-0 flex-1">
        <UButton
          color="neutral"
          variant="outline"
          size="sm"
          icon="i-lucide-arrow-left-right"
          :disabled="isCalculating"
          label="Convert"
          class="font-mono min-w-8 shrink"
          :ui="{ label: 'truncate', leadingIcon: 'shrink-0' }"
          @click="isConvertOpen = true"
        />

        <USelect
          v-model="selectedSolver"
          :items="solverItems"
          value-key="value"
          size="sm"
          icon="i-lucide-cpu"
          :disabled="isCalculating"
          aria-label="Select SMT solver"
          class="w-44 min-w-20 shrink font-mono"
          :ui="{ content: 'min-w-max' }"
        >
          <template #default>
            <span class="truncate">{{ currentSolverLabel }}</span>
          </template>
        </USelect>

        <UButton
          v-if="isCalculating"
          color="error"
          variant="solid"
          size="sm"
          icon="i-lucide-square"
          label="Stop"
          class="shrink-0 whitespace-nowrap"
          @click="handleStop"
        />

        <UButton
          color="primary"
          variant="solid"
          size="sm"
          icon="i-lucide-play"
          :loading="isCalculating"
          :disabled="isCalculating"
          :label="isCalculating ? 'Solving...' : 'Solve'"
          class="shrink-0 whitespace-nowrap"
          @click="handleSolve"
        />
      </div>
    </div>

    <div
      :class="[
        'flex relative w-full bg-elevated/50 overflow-hidden transition-[height] duration-200',
        expanded
          ? 'h-[560px] lg:h-auto lg:flex-1 lg:min-h-0'
          : 'h-[560px] lg:h-[440px] border-b border-default'
      ]"
    >
      <div
        ref="numbersColumn"
        class="w-11 bg-elevated/40 border-r border-default pt-3.5 pb-9 flex flex-col select-none overflow-hidden shrink-0"
      >
        <div
          v-for="n in totalLines"
          :key="n"
          class="font-mono text-[0.92rem] leading-[22px] text-dimmed text-right pr-3"
        >
          {{ n - 1 }}
        </div>
      </div>

      <div class="relative flex-1 min-w-0 h-full">
        <pre
          ref="preRef"
          class="editor-layer highlight-layer"
        ><code v-html="highlightedCode" /></pre>

        <textarea
          ref="textareaRef"
          v-model="sourceCode"
          class="editor-layer input-layer"
          placeholder="// Enter constraints here..."
          spellcheck="false"
          @input="handleInput"
          @scroll="syncScroll"
          @click="syncScroll"
        />
      </div>
    </div>

    <div
      v-if="isCalculating && progressMsg"
      class="px-4 py-2.5 bg-elevated/60 border-b border-default"
    >
      <UAlert
        color="neutral"
        variant="subtle"
        icon="i-lucide-loader-circle"
        :ui="{ icon: 'animate-spin', description: 'font-mono text-xs italic break-all' }"
        :description="progressMsg"
      />
    </div>
  </div>

  <ConvertModal v-model:open="isConvertOpen" :source-code="sourceCode" />
</template>

<style scoped>
.editor-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 14px 14px 36px;
  font-family: var(--font-mono);
  font-size: 0.92rem;
  line-height: 22px;
  tab-size: 4;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-all;
  overflow-x: hidden;
  overflow-y: scroll;
  border: none;
  outline: none;
}

.highlight-layer {
  color: var(--ui-text);
  z-index: 1;
  pointer-events: none;
}

.highlight-layer :deep(code),
.highlight-layer :deep(span) {
  font-family: inherit;
  font-size: inherit;
  line-height: inherit;
  white-space: inherit;
  overflow-wrap: inherit;
  word-break: inherit;
}

.input-layer {
  background: transparent;
  color: transparent;
  -webkit-text-fill-color: transparent;
  caret-color: var(--ui-primary);
  resize: none;
  z-index: 2;
}
</style>
