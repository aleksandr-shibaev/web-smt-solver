<script setup>
import { useSmtConverter } from '../composables/useSmtConverter.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  sourceCode: { type: String, default: '' }
})

const emit = defineEmits(['update:open'])

const isModalOpen = computed({
  get: () => props.open,
  set: (v) => emit('update:open', v)
})

const { isConverting, convertProblem, decodeExternal } = useSmtConverter()

const activeFmt = ref('smtlib')
const exportPayload = shallowRef(null)
const errText = ref('')
const userRawOutput = ref('')
const decodeErr = ref('')
const finalModel = ref(null)
const isCopied = ref(false)

const FORMAT_TABS = [
  { id: 'smtlib', label: 'SMT-LIB', ext: 'problem.smt2', hint: 'sat\n((x #x05))' },
  { id: 'dimacs', label: 'DIMACS', ext: 'problem.cnf', hint: 's SATISFIABLE\nv 1 -2 0' },
  { id: 'subsetsum', label: 'Subset Sum', ext: 'problem.subset', hint: 's SATISFIABLE\nv 1 0 1' }
]

const currentTab = computed(
  () => FORMAT_TABS.find((t) => t.id === activeFmt.value) || FORMAT_TABS[0]
)
const generatedText = computed(() => exportPayload.value?.converted?.text || '')

async function loadFormat(fmt) {
  activeFmt.value = fmt
  errText.value = ''
  decodeErr.value = ''
  userRawOutput.value = ''
  finalModel.value = null
  exportPayload.value = null

  try {
    exportPayload.value = await convertProblem(props.sourceCode, fmt)
  } catch (err) {
    errText.value = err?.msg || err?.message || 'Failed to convert equations'
  }
}

watch(
  () => props.open,
  (opened) => {
    if (opened) loadFormat('smtlib')
  }
)

async function copyExport() {
  if (!generatedText.value) return
  await navigator.clipboard.writeText(generatedText.value)
  isCopied.value = true
  setTimeout(() => {
    isCopied.value = false
  }, 1500)
}

function saveExportFile() {
  if (!generatedText.value) return
  const blob = new Blob([generatedText.value], { type: 'text/plain;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = currentTab.value.ext
  a.click()
  URL.revokeObjectURL(href)
}

async function runDecode() {
  decodeErr.value = ''
  if (!userRawOutput.value.trim()) {
    decodeErr.value = 'Paste external solver output first.'
    return
  }
  try {
    const res = await decodeExternal(
      userRawOutput.value,
      toRaw(exportPayload.value.converted),
      activeFmt.value
    )
    if (res === null) {
      decodeErr.value = 'Could not recognize solver output format.'
      return
    }
    finalModel.value = res
  } catch (err) {
    decodeErr.value = err?.msg || err?.message || 'Decoding failed'
  }
}
</script>

<template>
  <UModal
    v-model:open="isModalOpen"
    :ui="{
      content: 'max-w-6xl w-[94vw] h-[88vh] flex flex-col',
      body: 'flex-1 min-h-0 flex flex-col gap-4 overflow-hidden p-4 sm:p-5',
      footer: 'justify-between gap-4'
    }"
  >
    <template #header>
      <div class="flex flex-wrap items-center gap-3">
        <span class="font-bold text-base text-highlighted">
          Convert &amp; External Solver Import
        </span>
        <UBadge
          v-if="!errText"
          color="neutral"
          variant="subtle"
          class="font-mono"
          :label="currentTab.label"
        />
      </div>
    </template>

    <template #body>
      <UAlert
        v-if="errText"
        color="error"
        variant="soft"
        icon="i-lucide-triangle-alert"
        title="Compilation Error"
        :ui="{ description: 'font-mono text-xs whitespace-pre-wrap' }"
        :description="errText"
      />

      <template v-else>
        <UAlert
          v-if="exportPayload?.isUnsatStatic"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-x"
          title="UNSATISFIABLE"
          description="Contradiction detected during equation reduction."
        />
        <div v-else class="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            class="flex flex-col min-h-0 border border-default rounded-md overflow-hidden bg-default"
          >
            <div
              class="h-10 px-3 bg-muted/60 border-b border-default flex items-center justify-between gap-2 shrink-0"
            >
              <div class="flex items-center gap-1 min-w-0">
                <UButton
                  v-for="t in FORMAT_TABS"
                  :key="t.id"
                  :color="activeFmt === t.id ? 'primary' : 'neutral'"
                  :variant="activeFmt === t.id ? 'soft' : 'ghost'"
                  size="xs"
                  :label="t.label"
                  :disabled="isConverting"
                  class="font-mono"
                  @click="loadFormat(t.id)"
                />
              </div>

              <div class="flex items-center gap-1.5 shrink-0">
                <UButton
                  color="neutral"
                  variant="outline"
                  size="xs"
                  :icon="isCopied ? 'i-lucide-check' : 'i-lucide-copy'"
                  :label="isCopied ? 'Copied!' : 'Copy'"
                  class="font-mono"
                  @click="copyExport"
                />
                <UButton
                  color="neutral"
                  variant="outline"
                  size="xs"
                  icon="i-lucide-download"
                  :label="currentTab.ext"
                  class="font-mono"
                  @click="saveExportFile"
                />
              </div>
            </div>

            <textarea
              :value="isConverting ? 'Converting...' : generatedText"
              readonly
              spellcheck="false"
              class="flex-1 w-full p-3.5 font-mono text-xs leading-relaxed bg-default text-default resize-none border-none outline-none"
            />
          </div>

          <div
            class="flex flex-col min-h-0 border border-default rounded-md overflow-hidden bg-default"
          >
            <div
              class="h-10 px-3 bg-muted/60 border-b border-default flex items-center justify-between gap-2 shrink-0"
            >
              <span class="font-mono text-xs font-bold text-toned truncate">
                {{
                  finalModel !== null
                    ? '2. Decoded Result'
                    : '2. External Solver Output (Paste here)'
                }}
              </span>

              <UButton
                v-if="finalModel !== null"
                color="neutral"
                variant="outline"
                size="xs"
                icon="i-lucide-arrow-left"
                label="Back to Output"
                class="font-mono"
                @click="finalModel = null"
              />
            </div>

            <textarea
              v-if="finalModel === null"
              v-model="userRawOutput"
              :placeholder="currentTab.hint"
              spellcheck="false"
              class="flex-1 w-full p-3.5 font-mono text-xs leading-relaxed bg-default text-default resize-none border-none outline-none"
            />

            <div v-else class="flex-1 overflow-y-auto p-4 font-mono text-sm">
              <div v-if="finalModel === false" class="text-error font-semibold">
                false (UNSATISFIABLE)
              </div>
              <ul v-else class="space-y-1 text-default">
                <li v-for="(val, key) in finalModel" :key="key">
                  <span class="text-toned">{{ key }}</span> =
                  <span class="font-semibold text-highlighted">{{ val }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </template>
    </template>

    <template #footer>
      <span class="font-mono text-xs font-semibold text-error">{{ decodeErr }}</span>
      <div class="flex items-center gap-2 ml-auto">
        <UButton
          color="neutral"
          variant="outline"
          :label="
            finalModel === null && !errText && !exportPayload?.isUnsatStatic ? 'Cancel' : 'Close'
          "
          @click="isModalOpen = false"
        />
        <UButton
          v-if="finalModel === null && !errText && !exportPayload?.isUnsatStatic"
          color="primary"
          variant="solid"
          icon="i-lucide-check"
          label="Show Result"
          :disabled="Boolean(errText) || !generatedText || isConverting"
          @click="runDecode"
        />
      </div>
    </template>
  </UModal>
</template>
