const cache = new Map()

async function fetchJson(path) {
  if (cache.has(path)) return cache.get(path)
  const promise = fetch(path).then((res) => {
    if (!res.ok) throw new Error(`No se pudo cargar ${path} (${res.status})`)
    return res.json()
  })
  cache.set(path, promise)
  try {
    return await promise
  } catch (err) {
    cache.delete(path)
    throw err
  }
}

export function loadCurriculum() {
  return fetchJson('/data/curriculum.json')
}

export function loadWorkbook() {
  return fetchJson('/data/workbook.json')
}

export function loadVocab() {
  return fetchJson('/data/vocab.json')
}

export function loadGrammar() {
  return fetchJson('/data/grammar.json')
}

export function loadIeltsPack() {
  return fetchJson('/data/ielts_pack.json')
}

export function loadIeltsTests() {
  return fetchJson('/data/ielts_tests.json')
}

export function loadIeltsVocab() {
  return fetchJson('/data/ielts_vocab.json')
}

export function loadIeltsGuides() {
  return fetchJson('/data/ielts_guides.json')
}
