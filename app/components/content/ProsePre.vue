<script setup>
import { highlightCode } from '~/utils/highlight.js'

defineOptions({ inheritAttrs: false })

const props = defineProps({
  code: { type: String, default: '' },
  language: { type: String, default: null },
  filename: { type: String, default: null },
  meta: { type: String, default: null },
  class: { type: String, default: null }
})

const route = useRoute()
const attrs = useAttrs()
const sourceCode = usePlaygroundCode()
const resetTrigger = usePlaygroundResetTrigger()
const preRef = ref(null)
const highlightedHtml = ref('')
const copied = ref(false)
const blockIndex = ref(0)

const blockLang = computed(() => {
  const dataLang = attrs['data-lang'] || attrs.dataLang
  return String(dataLang || props.language || '').toLowerCase()
})

const isEproto = computed(() => {
  const lang = blockLang.value
  const cls = String(props.class || '').toLowerCase()

  if (lang && lang !== 'eproto' && lang !== 'e0') return false
  if (cls.includes('bash') || cls.includes('shell') || cls.includes('text')) return false

  return (
    lang === 'eproto' || lang === 'e0' || cls.includes('el-code') || cls.includes('eproto') || !lang
  )
})

const pageSlug = computed(() => {
  const clean = route.path.replace(/\/$/, '')
  return clean.split('/').pop() || 'intro'
})

const displayTitle = computed(() => {
  if (props.filename) return props.filename
  if (isEproto.value) {
    return blockIndex.value > 0 ? `${pageSlug.value}_${blockIndex.value}.e0` : '.e0'
  }
  return blockLang.value || 'bash'
})

function updateIndex() {
  if (!preRef.value || !isEproto.value) return
  const root = preRef.value.closest('article') || document
  const allEprotoPres = Array.from(root.querySelectorAll('pre[data-eproto="true"]'))
  const idx = allEprotoPres.indexOf(preRef.value)
  if (idx >= 0) {
    blockIndex.value = idx + 1
  }
}

function applyHighlight() {
  if (!preRef.value) return
  const raw = (props.code || preRef.value.innerText || '').trim()
  highlightedHtml.value = raw && isEproto.value ? highlightCode(raw) : ''
}

onMounted(() => {
  applyHighlight()
  updateIndex()
})

watch(
  () => props.code,
  () => {
    applyHighlight()
    nextTick(updateIndex)
  }
)

function handleCopy() {
  const text = (props.code || preRef.value?.innerText || '').trim()
  if (!text) return

  if (isEproto.value) {
    sourceCode.value = text
    resetTrigger.value++
  } else {
    navigator.clipboard?.writeText(text)
  }

  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 1500)
}
</script>

<template>
  <div class="my-5 border border-default rounded-lg bg-elevated/50 overflow-hidden not-prose">
    <div
      class="px-4 py-2 bg-elevated/80 border-b border-default flex items-center justify-between gap-2"
    >
      <span class="font-mono text-xs font-medium text-toned truncate">
        {{ displayTitle }}
      </span>

      <UButton
        :color="copied ? 'success' : isEproto ? 'primary' : 'neutral'"
        :variant="copied ? 'soft' : 'ghost'"
        size="xs"
        :icon="copied ? 'i-lucide-check' : isEproto ? 'i-lucide-arrow-right' : 'i-lucide-copy'"
        :label="copied ? 'Copied' : isEproto ? 'To Editor' : 'Copy'"
        class="font-mono"
        @click="handleCopy"
      />
    </div>

    <pre
      ref="preRef"
      :data-eproto="isEproto ? 'true' : undefined"
      class="p-4 overflow-x-auto m-0 font-mono text-sm leading-relaxed text-highlighted"
    ><code v-if="highlightedHtml" v-html="highlightedHtml" /><slot v-else /></pre>
  </div>
</template>
