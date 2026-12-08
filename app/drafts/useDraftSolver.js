import { ref } from 'vue'
import { useEprotoSolver } from '~/composables/useEprotoSolver.js'
import { SOLVER_TYPES } from '~~/shared/domain/solverTypes.js'

function extractStats(payload) {
  const stats = payload?.smtStats || payload?.stats || payload?.details || {}
  return {
    duration: payload?._timing?.duration ?? 0,
    vars: stats.vars ?? stats.varsCount ?? 0,
    clauses: stats.constraints ?? stats.clauses ?? stats.clausesCount ?? 0
  }
}

export function useDraftSolver({
  emit,
  onDecode,
  unsatMessage = 'UNSAT — No valid solution exists.'
}) {
  const solution = ref(null)
  const status = ref('')
  const stats = ref(null)
  const isOutdated = ref(false)

  const { isCalculating, progressMsg, solve, stop } = useEprotoSolver({
    onFinish: (payload) => {
      if (payload.isCrashError) {
        status.value = payload.message || 'Solver error'
        solution.value = null
        isOutdated.value = false
        return
      }

      stats.value = extractStats(payload)

      if (payload.isSat === false || !payload.inputVarsResults) {
        status.value = unsatMessage
        solution.value = null
        isOutdated.value = false
        return
      }

      const decoded = onDecode(payload.inputVarsResults, payload)
      if (!decoded) {
        status.value = 'Failed to decode solver variables.'
        solution.value = null
        isOutdated.value = false
        return
      }

      status.value = 'SAT'
      solution.value = decoded
      isOutdated.value = false
    }
  })

  function clearResult() {
    solution.value = null
    status.value = ''
    stats.value = null
    isOutdated.value = false
  }

  function markOutdated() {
    if (solution.value) {
      isOutdated.value = true
    }
  }

  function runGeneratedCode(generatedCode) {
    clearResult()
    emit?.('copy-code', generatedCode)
    solve(generatedCode, { solverType: SOLVER_TYPES.BUILTIN })
  }

  return {
    isCalculating,
    progressMsg,
    solution,
    status,
    stats,
    isOutdated,
    clearResult,
    markOutdated,
    runGeneratedCode,
    stop
  }
}
