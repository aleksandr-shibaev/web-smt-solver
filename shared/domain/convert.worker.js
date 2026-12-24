import { WORKER_EVENTS } from './workerEvents.js'

let MainClass = null
let isSatRuntimeReady = false

async function ensureSatRuntime(baseUrl) {
  if (isSatRuntimeReady) return

  const wasmWrapperUrl = new URL('libs/wasmSatSolver.js', baseUrl).href
  const satBundleUrl = new URL('libs/satBundle.min.js', baseUrl).href

  const [{ createWasmSatSolver }, satModule] = await Promise.all([
    import(/* @vite-ignore */ wasmWrapperUrl),
    import(/* @vite-ignore */ satBundleUrl)
  ])

  globalThis.ProtoSolverMain = satModule.EquationSolver || satModule.Main || satModule.default
  globalThis.defaultSatSolverCallback = await createWasmSatSolver()

  isSatRuntimeReady = true
}

self.addEventListener('message', async (e) => {
  const { action, code, format, rawOutput, converted, baseUrl } = e.data || {}

  try {
    if (baseUrl) {
      globalThis.__BASE_URL__ = baseUrl
      globalThis.baseUrl = baseUrl
    }

    if (!MainClass) {
      const bundleUrl = new URL('libs/smtBundle.min.js', baseUrl).href
      const module = await import(/* @vite-ignore */ bundleUrl)
      const { Main, RationalNumber, Token, SolverError, BooleanValue } = module
      Object.assign(globalThis, { Main, RationalNumber, Token, SolverError, BooleanValue })
      MainClass = Main || module.default
    }

    if (format === 'dimacs') {
      await ensureSatRuntime(baseUrl)
    }

    const solver = MainClass.create()

    if (action === 'decode') {
      const decoded = solver.decode(rawOutput, converted, format)
      postMessage({
        type: WORKER_EVENTS.SUCCESS,
        payload: decoded
      })
      return
    }

    const result = await solver.solve(code, format)

    if (result && result.results === false) {
      postMessage({
        type: WORKER_EVENTS.SUCCESS,
        payload: { isUnsatStatic: true }
      })
      return
    }

    postMessage({
      type: WORKER_EVENTS.SUCCESS,
      payload: {
        isUnsatStatic: false,
        converted: result
      }
    })
  } catch (err) {
    console.error('[Convert Worker Error]:', err)
    postMessage({
      type: WORKER_EVENTS.FAILURE,
      payload: {
        name: err?.name || 'SolverError',
        msg: err?.msg || err?.message || 'Conversion Error occurred',
        message: err?.message || err?.msg || 'Conversion Error occurred',
        details: err?.details || '',
        line: err?.line,
        type: err?.type,
        stack: err?.stack || ''
      }
    })
  }
})
