import wasmUrl from './engine/janulus_engine.wasm?url'

let enginePromise = null
let cachedOutCap = 1 << 18 // 256 KB avoids double-execution on default 1296-phrase matrices

/** Instancia el módulo WASM escrito en Blood (engine/main.blood). */
function loadEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      const response = await fetch(wasmUrl)
      const bytes = await response.arrayBuffer()
      const { instance } = await WebAssembly.instantiate(bytes, {})
      const e = instance.exports
      if (typeof e.__wasm_call_ctors === 'function') e.__wasm_call_ctors()
      if (
        !e.janulus_generate ||
        !e.janulus_generate_v2 ||
        !e.janulus_diff ||
        !e.janulus_srs_next ||
        !e.blood_alloc ||
        !e.blood_free
      ) {
        throw new Error('El módulo Blood no expone la ABI v0.3 esperada')
      }
      return e
    })()
  }
  return enginePromise
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

async function invokeJson(fnName, payload) {
  const e = await loadEngine()
  const fn = e[fnName]
  const input = encoder.encode(JSON.stringify(payload))
  const inLen = Math.max(input.length, 1)
  const inPtr = e.blood_alloc(inLen, 1) >>> 0
  if (!inPtr) throw new Error('Blood: no se pudo reservar memoria para la entrada')

  let outCap = cachedOutCap
  let outPtr = 0
  try {
    new Uint8Array(e.memory.buffer, inPtr, input.length).set(input)
    outPtr = e.blood_alloc(outCap, 1) >>> 0
    if (!outPtr) throw new Error('Blood: no se pudo reservar memoria para la salida')

    let needed = fn(inPtr, input.length, outPtr, outCap)
    if (needed > outCap) {
      e.blood_free(outPtr, outCap)
      outPtr = 0
      outCap = Math.ceil(needed / 65536) * 65536
      cachedOutCap = Math.max(cachedOutCap, outCap)
      outPtr = e.blood_alloc(outCap, 1) >>> 0
      if (!outPtr) throw new Error('Blood: no se pudo ampliar el buffer de salida')
      needed = fn(inPtr, input.length, outPtr, outCap)
    }

    const json = decoder.decode(new Uint8Array(e.memory.buffer, outPtr, needed))
    const data = JSON.parse(json)
    if (data.error) throw new Error(`Blood: ${data.error}`)
    return data
  } finally {
    if (outPtr) e.blood_free(outPtr, outCap)
    e.blood_free(inPtr, inLen)
  }
}

/** ABI v1: sujeto × modal × acción (solo afirmativas). */
export async function generatePhrases(matrix) {
  const data = await invokeJson('janulus_generate', matrix)
  return data.phrases
}

/** ABI v2: sujeto × patrón × acción × polaridad (aff / neg / q), con metadatos de truncado. */
export async function generatePlanV2(matrixV2) {
  return invokeJson('janulus_generate_v2', matrixV2)
}

export async function generatePhrasesV2(matrixV2) {
  const data = await invokeJson('janulus_generate_v2', matrixV2)
  return data.phrases
}

/** Word-level LCS dictation / active-recall diff executed in Blood/WASM. */
export async function diffInBlood(attempt, target) {
  return invokeJson('janulus_diff', { attempt: String(attempt || ''), target: String(target || '') })
}

/** SM-2 spaced repetition scheduler executed in Blood/WASM. */
export async function scheduleSrsInBlood(req) {
  return invokeJson('janulus_srs_next', req)
}
