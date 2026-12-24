import { WORKER_EVENTS } from './workerEvents.js'
import { SOLVER_TYPES } from './solverTypes.js'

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

function serializeForWorker(value, seen = new WeakSet()) {
  if (typeof value === 'function') return undefined
  if (value === null || typeof value !== 'object') return value
  if (seen.has(value)) return undefined

  if (typeof value.print === 'function') {
    return value.print()
  }
  if (value.toString !== Object.prototype.toString && value.toString !== Array.prototype.toString) {
    return value.toString()
  }

  seen.add(value)

  if (Array.isArray(value)) {
    return value.map((item) => serializeForWorker(item, seen))
  }

  const out = {}
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === 'function') continue
    out[k] = serializeForWorker(v, seen)
  }
  return out
}

self.addEventListener('message', async (e) => {
  const { code, baseUrl, solverType = SOLVER_TYPES.KISSAT } = e.data || {}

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

    if (solverType === SOLVER_TYPES.KISSAT) {
      await ensureSatRuntime(baseUrl)
      MainClass.setEproto()
    } else if (solverType === SOLVER_TYPES.CVC5) {
      if (!globalThis.defaultCvc5Solver) {
        const cvc5Url = new URL('libs/cvc5/cvc5.js', baseUrl).href
        const cvc5Mod = await import(/* @vite-ignore */ cvc5Url)
        globalThis.defaultCvc5Solver = cvc5Mod.default || cvc5Mod
      }
      MainClass.setBVCvc5()
    } else {
      MainClass.setInterval()
    }

    const solver = MainClass.create()

    if (typeof solver.addOnProgress === 'function') {
      solver.addOnProgress((msg) => {
        postMessage({
          type: WORKER_EVENTS.PROGRESS,
          payload: msg
        })
      })
    }

    const readyResult = await solver.solve(code)

    postMessage({
      type: WORKER_EVENTS.SUCCESS,
      payload: serializeForWorker(readyResult)
    })
  } catch (err) {
    console.error('[SMT Worker Error]:', err)
    postMessage({
      type: WORKER_EVENTS.FAILURE,
      payload: {
        name: err?.name || 'SolverError',
        msg: err?.msg || err?.message || 'Solver Error occurred',
        message: err?.message || err?.msg || 'Solver Error occurred',
        details: err?.details || '',
        line: err?.line,
        type: err?.type,
        stack: err?.stack || ''
      }
    })
  }
})
