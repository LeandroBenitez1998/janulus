import { invokeJsonSync } from './engine.js'

function toVoiceInfo(voice) {
  return {
    name: String(voice?.name || ''),
    lang: String(voice?.lang || ''),
    voice_uri: String(voice?.voiceURI || ''),
  }
}

function baseVoicesReq() {
  return {
    op: 'novelty',
    voice: { name: '', lang: '', voice_uri: '' },
    voices: [],
    saved_uri: '',
  }
}

function buildLookup(allVoices = []) {
  const byKey = new Map()
  for (const v of allVoices) {
    byKey.set(`${v?.voiceURI || ''}::${v?.name || ''}`, v)
  }
  return byKey
}

/** Detects novelty voices via Blood/WASM (`janulus_voices`). */
export function isNoveltyVoice(voice) {
  return invokeJsonSync('janulus_voices', {
    ...baseVoicesReq(),
    op: 'novelty',
    voice: toVoiceInfo(voice),
  }).value
}

/** Returns clean English voices sorted from most natural to least via Blood/WASM. */
export function filterNaturalVoices(allVoices = []) {
  if (!allVoices?.length) return []
  const lookup = buildLookup(allVoices)
  const ranked = invokeJsonSync('janulus_voices', {
    ...baseVoicesReq(),
    op: 'filter',
    voices: allVoices.map(toVoiceInfo),
  }).voices
  return ranked.map((v) => lookup.get(`${v.voice_uri}::${v.name}`)).filter(Boolean)
}

export function pickBestVoice(allVoices = [], savedURI = '') {
  if (!allVoices?.length) return null
  const lookup = buildLookup(allVoices)
  const res = invokeJsonSync('janulus_voices', {
    ...baseVoicesReq(),
    op: 'pick',
    voices: allVoices.map(toVoiceInfo),
    saved_uri: String(savedURI || ''),
  })
  if (!res.found) return null
  return lookup.get(`${res.voice.voice_uri}::${res.voice.name}`) || null
}
