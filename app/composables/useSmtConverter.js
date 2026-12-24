import { WORKER_EVENTS } from '../../shared/domain/workerEvents.js'

export function useSmtConverter() {
  const cfg = useRuntimeConfig()
  const isConverting = ref(false)

  const runWorkerTask = (payload) =>
    new Promise((resolve, reject) => {
      const w = new Worker(new URL('../../shared/domain/convert.worker.js', import.meta.url), {
        type: 'module'
      })
      const rootUrl = new URL(cfg.app.baseURL, window.location.origin).href

      w.onmessage = (evt) => {
        const { type, payload: data } = evt.data || {}
        if (type === WORKER_EVENTS.PROGRESS) return
        w.terminate()
        if (type === WORKER_EVENTS.SUCCESS) resolve(data)
        else reject(data)
      }

      w.onerror = (err) => {
        w.terminate()
        reject(new Error(err?.message || 'Convert worker failed'))
      }

      w.postMessage({ ...payload, baseUrl: rootUrl })
    })

  const convertProblem = async (src, fmt) => {
    isConverting.value = true
    try {
      return await runWorkerTask({ action: 'convert', code: src, format: fmt })
    } finally {
      isConverting.value = false
    }
  }

  const decodeExternal = (raw, state, fmt) =>
    runWorkerTask({ action: 'decode', rawOutput: raw, converted: state, format: fmt })

  return { isConverting, convertProblem, decodeExternal }
}
