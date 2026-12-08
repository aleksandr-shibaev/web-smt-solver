import { WORKER_EVENTS } from './workerEvents.js'

let EquationSolverClass = null

self.addEventListener('message', async (e) => {
  const { code, baseUrl } = e.data || {}

  try {
    if (!EquationSolverClass) {
      const bundleUrl = new URL('libs/mainBundle.min.js', baseUrl).href
      const module = await import(/* @vite-ignore */ bundleUrl)
      EquationSolverClass = module.EquationSolver || module.default
    }

    const solver = new EquationSolverClass()

    if (typeof solver.addOnProgress === 'function') {
      solver.addOnProgress((msg) => {
        postMessage({
          type: WORKER_EVENTS.PROGRESS,
          payload: msg
        })
      })
    }

    const readyResult = solver.solve(code)

    postMessage({
      type: WORKER_EVENTS.SUCCESS,
      payload: readyResult
    })
  } catch (err) {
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
