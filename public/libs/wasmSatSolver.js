let cachedApi = null;

async function getKissatApi() {
    if (cachedApi) return cachedApi;

    const module = await import('./wasm/kissat.js');
    const factory = module.default || module.Module || module;

    const mod = await factory();

    cachedApi = {
        init: mod._ipasir_init || mod._wasm_kissat_init || mod._kissat_init,
        add: mod._ipasir_add || mod._kissat_add,
        solve: mod._ipasir_solve || mod._wasm_kissat_solve,
        val: mod._ipasir_val || mod._kissat_value,
        release: mod._ipasir_release || mod._kissat_release
    };

    return cachedApi;
}

export async function createWasmSatSolver() {
    const api = await getKissatApi();

    return function (clauses) {
        if (!clauses || !clauses.length) return {};

        const ptr = api.init();
        const nameToId = new Map();
        const idToName = [''];
        let nextId = 1;

        function getVarId(name) {
            let id = nameToId.get(name);
            if (id === undefined) {
                id = nextId++;
                nameToId.set(name, id);
                idToName.push(name);
            }
            return id;
        }

        try {
            for (let i = 0; i < clauses.length; i++) {
                const clause = clauses[i];
                for (let j = 0; j < clause.length; j++) {
                    const str = String(clause[j]);
                    const isNeg = str.startsWith('!');
                    const varName = isNeg ? str.slice(1) : str;
                    const id = getVarId(varName);
                    api.add(ptr, isNeg ? -id : id);
                }
                api.add(ptr, 0);
            }

            const status = api.solve(ptr);
            if (status !== 10) {
                return false;
            }

            const assignment = {};
            const varsCount = nextId - 1;
            for (let id = 1; id <= varsCount; id++) {
                const res = api.val(ptr, id);
                assignment[idToName[id]] = res > 0 ? 1 : 0;
            }

            return assignment;
        } finally {
            api.release(ptr);
        }
    };
}

globalThis.createWasmSatSolver = createWasmSatSolver;
