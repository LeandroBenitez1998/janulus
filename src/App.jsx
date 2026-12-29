import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import {
  computeStreak,
  loadCoachState,
  recordDailyActivity,
  saveCoachState,
  todayKey,
  toggleBlockDone,
} from './coach.js'
import { loadCurriculum } from './content.js'
import {
  addChunkToMatrix,
  createMatrixFromPreset,
  loadActiveLevel,
  loadLastTopic,
  loadMatrixV2,
  saveActiveLevel,
  saveLastTopic,
  saveMatrixV2,
} from './data.js'
import { generatePlanV2 } from './engine.js'
import {
  applyGameEvent,
  applyStreakFreezeIfNeeded,
  claimDailyChest,
  claimQuestReward,
  loadGameState,
  mergeActivityWithFreezes,
  saveGameState,
} from './gamification.js'
import {
  playBreeze,
  playCelebration,
  playClasp,
  playCombo,
  playCorrect,
  playEasy,
  playNotch,
  playPulse,
  playQuest,
  playStreak,
  playSweep,
  playTab,
  playTick,
  playTreasure,
  playUnclasp,
  playUpgrade,
  playWrong,
  setSoundEnabled,
} from './sound.js'
import {
  loadPlacement,
  savePlacement,
} from './science.js'
import {
  enrollItem,
  getDueItems,
  getLeechItems,
  interleaveItems,
  loadSrs,
  overrideLastFailure,
  phraseKey,
  reviewItem,
  saveSrs,
} from './srs.js'
import {
  NAV_ROUTES,
  navigateToTab,
  resolveTabFromPath,
  titleForTab,
} from './router.js'
import { useSpeech } from './useSpeech.js'
import { useAutoCoach } from './useAutoCoach.js'
import { useStrandTracker } from './useStrandTracker.js'
import AutoCoachCard from './components/AutoCoachCard.jsx'
import CelebrationLayer from './components/CelebrationLayer.jsx'
import CommandPalette from './components/CommandPalette.jsx'
import DocsView from './components/DocsView.jsx'
import DopamineHud from './components/DopamineHud.jsx'
import FocusTimerPill from './components/FocusTimerPill.jsx'
import ExamsView from './components/ExamsView.jsx'
import FeedbackBanner from './components/FeedbackBanner.jsx'
import GooeyNav from './components/GooeyNav.jsx'
import ListeningView from './components/ListeningView.jsx'
import MatrixView from './components/MatrixView.jsx'
import PlacementModal from './components/PlacementModal.jsx'
import PracticeView from './components/PracticeView.jsx'
import ProgressView from './components/ProgressView.jsx'
import ReviewQueueModal from './components/ReviewQueueModal.jsx'
import SpeakingView from './components/SpeakingView.jsx'
import StudyView from './components/StudyView.jsx'
import TodayView from './components/TodayView.jsx'

const TABS = NAV_ROUTES.map(({ id, label }) => ({ id, label }))

function initialTabFromPath() {
  if (typeof window === 'undefined') return 'today'
  return resolveTabFromPath(window.location.pathname)
}

const GOOD_LINES = ['¡Bien ahí!', '¡Impecable!', '¡A fuego!', '¡Sin dudarlo!', '¡Clavada!']
const EASY_LINES = ['¡Fluidez pura!', '¡Como nativo!', '¡Volando!', '¡Nivel pro!']
const RETRY_LINES = ['Tranquilo, va saliendo.', 'Buen intento, fijala ahora.', 'Casi: en 10 min vuelve.']

function pickLine(list, seed) {
  return list[Math.abs(seed) % list.length]
}

export default function App() {
  const [tab, setTabState] = useState(initialTabFromPath)

  const setTab = useCallback((nextTab, opts) => {
    setTabState(nextTab)
    navigateToTab(nextTab, opts)
  }, [])
  const [practiceMode, setPracticeMode] = useState('recall')
  const [listeningMode, setListeningMode] = useState('dictation')
  const [speakingMode, setSpeakingMode] = useState('roleplay')
  const [studySubtab, setStudySubtab] = useState('workbook')
  const [examActivity, setExamActivity] = useState(null)
  const [cmdkOpen, setCmdkOpen] = useState(false)
  const { strandsState } = useStrandTracker({
    tab,
    practiceMode,
    listeningMode,
    speakingMode,
    studySubtab,
    examActivity,
  })
  const [activeLevel, setActiveLevel] = useState(loadActiveLevel)
  const [lastTopicId, setLastTopicId] = useState(loadLastTopic)
  const [curriculum, setCurriculum] = useState(null)
  const [curriculumError, setCurriculumError] = useState(null)
  const [matrix, setMatrix] = useState(loadMatrixV2)
  const [srs, setSrs] = useState(loadSrs)
  const srsRef = useRef(srs)
  useEffect(() => {
    srsRef.current = srs
  }, [srs])
  const [coachState, setCoachState] = useState(loadCoachState)
  const coachRef = useRef(coachState)
  useEffect(() => {
    coachRef.current = coachState
  }, [coachState])
  const [game, setGame] = useState(() => {
    const initial = loadGameState()
    const coach = loadCoachState()
    const freezeCheck = applyStreakFreezeIfNeeded(initial, coach.activity)
    if (freezeCheck.used) saveGameState(freezeCheck.state)
    return freezeCheck.state
  })
  const [phrases, setPhrases] = useState([])
  const [engine, setEngine] = useState({ ready: false, error: null, ms: null, truncated: false, totalPossible: 0 })
  const [toast, setToast] = useState(null)
  const [banner, setBanner] = useState(null)
  const [pops, setPops] = useState([])
  const [confettiKey, setConfettiKey] = useState(0)
  const [hudPulse, setHudPulse] = useState(0)
  const [modal, setModal] = useState(null)
  const [placement, setPlacement] = useState(loadPlacement)
  const [showPlacement, setShowPlacement] = useState(false)
  const [reviewSession, setReviewSession] = useState(null)
  const gameRef = useRef(game)
  const seqRef = useRef(0)
  const bannerTimerRef = useRef(null)
  const speech = useSpeech()
  const autoCoach = useAutoCoach({ activeLevel })

  useEffect(() => {
    gameRef.current = game
  }, [game])

  const commitGame = useCallback((nextState) => {
    gameRef.current = nextState
    setGame(nextState)
    saveGameState(nextState)
  }, [])

  useEffect(() => {
    setSoundEnabled(game.soundEnabled !== false)
  }, [game.soundEnabled])

  useEffect(() => {
    if (!engine.ready && !engine.error) playPulse()
  }, [engine.ready, engine.error])

  useEffect(() => {
    let alive = true
    loadCurriculum()
      .then((data) => {
        if (!alive) return
        setCurriculum(data)
      })
      .catch((err) => {
        if (!alive) return
        setCurriculumError(err?.message || 'No se pudo cargar curriculum.json')
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const started = performance.now()
    generatePlanV2(matrix)
      .then((plan) => {
        if (cancelled) return
        setPhrases(plan.phrases || [])
        setEngine({
          ready: true,
          error: null,
          ms: performance.now() - started,
          truncated: Boolean(plan.truncated),
          totalPossible: Number(plan.total_possible || 0),
        })
      })
      .catch((err) => {
        if (cancelled) return
        setPhrases([])
        setEngine({
          ready: true,
          error: err?.message || 'Error al ejecutar el motor Blood v2',
          ms: null,
          truncated: false,
          totalPossible: 0,
        })
      })
    return () => {
      cancelled = true
    }
  }, [matrix])

  const mergedActivity = useMemo(
    () => mergeActivityWithFreezes(coachState?.activity, game?.frozenDays),
    [coachState?.activity, game?.frozenDays],
  )
  const streak = useMemo(() => computeStreak(mergedActivity), [mergedActivity])

  const showToast = useCallback((msg) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400)
  }, [])

  const spawnPop = useCallback((text, sub = '', tone = 'default') => {
    seqRef.current += 1
    const id = seqRef.current
    setPops((prev) => [...prev.slice(-4), { id, text, sub, tone }])
    window.setTimeout(() => {
      setPops((prev) => prev.filter((p) => p.id !== id))
    }, 1150)
  }, [])

  const showBanner = useCallback((payload) => {
    seqRef.current += 1
    const id = seqRef.current
    setBanner({ ...payload, id })
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current)
    bannerTimerRef.current = window.setTimeout(() => {
      setBanner((cur) => (cur?.id === id ? null : cur))
    }, 2600)
  }, [])

  const presentReward = useCallback(
    (reward, opts = {}) => {
      if (!reward || reward.duplicate) return
      const id = (seqRef.current += 1)

      if (reward.xpGained > 0) {
        setHudPulse((k) => k + 1)
        const multSub = reward.multiplier > 1 ? `Combo ×${reward.multiplier}!` : ''
        spawnPop(
          `+${reward.xpGained} XP`,
          reward.comboMilestone ? `${reward.comboMilestone} seguidas` : multSub,
          reward.isNegative ? 'muted' : reward.multiplier > 1 || reward.isPerfect ? 'gold' : 'default',
        )
      }

      if (reward.leveledUp && reward.newLevel) {
        playUpgrade()
        setConfettiKey((k) => k + 1)
        setModal({
          icon: `${reward.newLevel.level}`,
          eyebrow: '¡SUBISTE DE NIVEL!',
          title: `Nivel ${reward.newLevel.level} · ${reward.newLevel.rank}`,
          body: 'Tu constancia paga. Cada frase automatizada te acerca al inglés sin traducir.',
          chip: `${reward.newLevel.xp} XP acumulados`,
        })
      } else if (reward.chestOpened) {
        playTreasure()
        setConfettiKey((k) => k + 1)
        setModal({
          icon: '◆',
          eyebrow: 'COFRE DIARIO',
          title: `+${reward.xpGained} XP desbloqueados`,
          body: reward.freezeEarned
            ? 'Completaste las 3 misiones del día y ganaste +1 protector de racha.'
            : 'Completaste las 3 misiones del día. ¡Mañana vamos por más!',
          chip: reward.freezeEarned ? '❄ +1 Protector de racha' : '3/3 Misiones',
        })
      } else if (reward.dailyGoalHit) {
        playCelebration()
        setConfettiKey((k) => k + 1)
        setModal({
          icon: '★',
          eyebrow: 'META DIARIA CUMPLIDA',
          title: '¡Llegaste a tu objetivo de hoy!',
          body: reward.freezeEarned
            ? 'Además sumaste +1 protector de racha para cuidar tu progreso.'
            : 'Tu cerebro ya fijó otro ladrillo de inglés hoy. ¡Seguí así si querés bonus!',
          chip: `${game.dailyGoalXp || 100} XP hoy`,
        })
      } else if (reward.isPerfect || reward.type === 'quest:claim' || reward.newlyCompletedQuests?.length) {
        playQuest()
        setConfettiKey((k) => k + 1)
      } else if (reward.comboMilestone) {
        playCombo()
        setConfettiKey((k) => k + 1)
      } else if (reward.isNegative) {
        playWrong()
      } else if (reward.type?.endsWith(':easy')) {
        playEasy(reward.combo)
      } else if (reward.xpGained > 0) {
        playCorrect(reward.combo)
      }

      if (opts.banner !== false && reward.xpGained > 0) {
        if (reward.isPerfect) {
          showBanner({
            tone: 'gold',
            title: '¡Dictado exacto al 100%!',
            sub: 'Oído quirúrgico — sumaste logro y racha.',
            xp: reward.xpGained,
            multiplier: reward.multiplier,
          })
        } else if (reward.isNegative) {
          showBanner({
            tone: 'retry',
            title: pickLine(RETRY_LINES, id),
            sub: reward.comboBroken ? 'El combo se reinició, el esfuerzo suma igual.' : 'Volvé a repetirla en voz alta.',
            xp: reward.xpGained,
            multiplier: 1,
          })
        } else if (reward.type === 'quest:claim') {
          showBanner({
            tone: 'gold',
            title: `Misión cobrada: ${reward.questTitle}`,
            sub: 'Cada misión acerca el cofre diario.',
            xp: reward.xpGained,
            multiplier: 1,
          })
        } else if (reward.newlyCompletedQuests?.length) {
          showBanner({
            tone: 'gold',
            title: `¡Misión lista: ${reward.newlyCompletedQuests[0].title}!`,
            sub: 'Pasá por Hoy para cobrar tu recompensa.',
            xp: reward.xpGained,
            multiplier: reward.multiplier,
          })
        } else if (reward.comboMilestone) {
          showBanner({
            tone: 'gold',
            title: `¡Combo de ${reward.comboMilestone} seguidas!`,
            sub: `Multiplicador activo ×${reward.multiplier} XP.`,
            xp: reward.xpGained,
            multiplier: reward.multiplier,
          })
        } else if (reward.type?.endsWith(':easy')) {
          showBanner({
            tone: 'good',
            title: pickLine(EASY_LINES, id),
            sub: reward.combo >= 2 ? `${reward.combo} seguidas sin frenar.` : '',
            xp: reward.xpGained,
            multiplier: reward.multiplier,
          })
        } else {
          showBanner({
            tone: 'good',
            title: opts.title || pickLine(GOOD_LINES, id),
            sub: reward.combo >= 2 ? `${reward.combo} seguidas.` : '',
            xp: reward.xpGained,
            multiplier: reward.multiplier,
          })
        }
      } else if (reward.newAchievements?.length && !reward.leveledUp && !reward.chestOpened && !reward.dailyGoalHit) {
        const ach = reward.newAchievements[0]
        showToast(`Logro desbloqueado: ${ach.title}`)
      }
    },
    [game.dailyGoalXp, showBanner, showToast, spawnPop],
  )

  const dispatchGame = useCallback(
    (event, opts = {}) => {
      const { state, reward } = applyGameEvent(gameRef.current, event, {
        streak: opts.streak ?? streak,
        allBlocksDone: opts.allBlocksDone,
      })
      commitGame(state)
      presentReward(reward, opts)
      return reward
    },
    [commitGame, presentReward, streak],
  )

  const updateMatrix = useCallback((next) => {
    setMatrix(next)
    saveMatrixV2(next)
  }, [])

  const selectPreset = useCallback(
    (presetId) => {
      const next = createMatrixFromPreset(presetId)
      updateMatrix(next)
      playNotch()
      showToast(`Preset cargado: ${presetId}`)
    },
    [updateMatrix, showToast],
  )

  const togglePolarity = useCallback((polId) => {
    playNotch()
    setMatrix((prev) => {
      const cur = prev.polarities?.length ? prev.polarities : ['aff']
      const has = cur.includes(polId)
      if (has && cur.length === 1) return prev
      const nextPols = has ? cur.filter((p) => p !== polId) : [...cur, polId]
      const order = ['aff', 'neg', 'q']
      nextPols.sort((a, b) => order.indexOf(a) - order.indexOf(b))
      const next = { ...prev, polarities: nextPols }
      saveMatrixV2(next)
      return next
    })
  }, [])

  const resetMatrix = useCallback(() => {
    updateMatrix(createMatrixFromPreset(matrix.presetId))
  }, [matrix.presetId, updateMatrix])

  const handleSelectLevel = useCallback((lv) => {
    playNotch()
    setActiveLevel(lv)
    saveActiveLevel(lv)
  }, [])

  const handleSelectTopic = useCallback((tid) => {
    playNotch()
    setLastTopicId(tid)
    saveLastTopic(tid)
  }, [])

  const logActivity = useCallback((amount = 1) => {
    const next = recordDailyActivity(coachRef.current, amount)
    coachRef.current = next
    saveCoachState(next)
    setCoachState(next)
    return computeStreak(mergeActivityWithFreezes(next.activity, gameRef.current?.frozenDays))
  }, [])

  const handleToggleBlock = useCallback(
    (blockId) => {
      const day = todayKey()
      const wasDone = (coachState?.doneBlocks?.[day] || []).includes(blockId)
      const alreadyClaimed = (gameRef.current?.daily?.[day]?.claimedBlocks || []).includes(blockId)
      setCoachState((prev) => {
        const next = toggleBlockDone(prev, blockId)
        coachRef.current = next
        saveCoachState(next)
        return next
      })
      if (!wasDone) {
        const freshStreak = !alreadyClaimed ? logActivity(1) : streak
        if (freshStreak > streak) playStreak()
        const nextCount = (coachState?.doneBlocks?.[day] || []).length + 1
        dispatchGame(
          { type: 'block:complete', blockId },
          { allBlocksDone: nextCount >= 4, title: '¡Bloque completado!', streak: freshStreak },
        )
      } else {
        playTick()
      }
    },
    [coachState?.doneBlocks, dispatchGame, logActivity, streak],
  )

  const handleClaimQuest = useCallback(
    (questId) => {
      const { state, reward } = claimQuestReward(gameRef.current, questId, { streak })
      if (!reward?.xpGained) return
      commitGame(state)
      presentReward(reward)
    },
    [commitGame, presentReward, streak],
  )

  const handleClaimChest = useCallback(() => {
    const { state, reward } = claimDailyChest(gameRef.current, { streak })
    if (!reward?.xpGained) return
    commitGame(state)
    presentReward(reward)
  }, [commitGame, presentReward, streak])

  const handleToggleSound = useCallback(() => {
    const nextEnabled = gameRef.current.soundEnabled === false
    const next = { ...gameRef.current, soundEnabled: nextEnabled }
    if (nextEnabled) {
      setSoundEnabled(true)
      playClasp()
    } else {
      playUnclasp()
      setSoundEnabled(false)
    }
    commitGame(next)
  }, [commitGame])

  const handleSaveBriefing = useCallback((briefing) => {
    setCoachState((prev) => {
      const next = { ...prev, lastBriefing: briefing }
      saveCoachState(next)
      return next
    })
  }, [])

  const handleChangeSessionMode = useCallback((modeId) => {
    playNotch()
    setCoachState((prev) => {
      const next = { ...prev, sessionMode: modeId }
      saveCoachState(next)
      return next
    })
  }, [])

  const handleGradeItem = useCallback(
    (key, grade, meta, kind = 'phrase', opts = {}) => {
      const cleanMeta = { ...(meta || {}) }
      const isExact = Boolean(
        opts?.isExact ?? (kind === 'listening' && opts?.isExact !== false && cleanMeta.exact === true),
      )
      delete cleanMeta.exact

      const nextSrs = opts?.overrideFailure
        ? overrideLastFailure(srsRef.current, key, cleanMeta, kind)
        : reviewItem(srsRef.current, key, grade, cleanMeta, kind)
      srsRef.current = nextSrs
      saveSrs(nextSrs)
      setSrs(nextSrs)

      const freshStreak = opts?.overrideFailure ? streak : logActivity(1)
      let eventType = 'phrase:good'
      if (kind === 'phrase') eventType = `phrase:${grade}`
      else if (kind === 'listening') {
        eventType = isExact ? 'dictation:perfect' : `listening:${grade}`
      } else if (kind === 'wb') {
        eventType = grade === 'again' ? 'wb:wrong' : 'wb:correct'
      } else if (kind === 'vocab') {
        eventType = 'vocab:review'
      }
      dispatchGame({ type: eventType }, { streak: freshStreak })
    },
    [dispatchGame, logActivity, streak],
  )

  const handleGradePhrase = useCallback(
    (phrase, grade) => {
      handleGradeItem(
        phraseKey(phrase.text),
        grade,
        { text: phrase.text, es: phrase.es, level: phrase.level, topicId: phrase.topic_id },
        'phrase',
      )
    },
    [handleGradeItem],
  )

  const handleSpeakingEvent = useCallback(
    (type) => {
      const freshStreak = logActivity(1)
      dispatchGame(
        { type },
        {
          streak: freshStreak,
          title: type === 'speaking:feedback' ? '¡Práctica de habla corregida!' : '¡Buen turno en inglés!',
        },
      )
    },
    [dispatchGame, logActivity],
  )

  const handleEnrollSrs = useCallback(
    (key, kind, meta) => {
      if (srsRef.current[key]) {
        showToast('Ya está en tu cola SRS')
        return false
      }
      const nextSrs = enrollItem(srsRef.current, key, kind, meta)
      srsRef.current = nextSrs
      saveSrs(nextSrs)
      setSrs(nextSrs)
      const freshStreak = logActivity(1)
      dispatchGame(
        { type: 'vocab:review' },
        { streak: freshStreak, title: '¡Sumado a tu cola SRS!' },
      )
      return true
    },
    [dispatchGame, logActivity, showToast],
  )

  const handleAddChunkToMatrix = useCallback(
    (chunk) => {
      const { matrix: next, added } = addChunkToMatrix(matrix, chunk)
      if (!added) {
        showToast('Ese bloque ya está en la matriz')
        return false
      }
      updateMatrix(next)
      playTick()
      showToast(`Agregado a la matriz: ${chunk.en}`)
      return true
    },
    [matrix, updateMatrix, showToast],
  )

  const handleOpenStudy = useCallback(
    (topicId) => {
      handleSelectTopic(topicId)
      const lv = curriculum?.topics?.[topicId]?.level
      if (lv) handleSelectLevel(lv)
      setTab('study')
    },
    [curriculum, handleSelectLevel, handleSelectTopic, setTab],
  )

  const handleOpenPreset = useCallback(
    (presetId) => {
      selectPreset(presetId)
      setTab('practice')
    },
    [selectPreset, setTab],
  )

  const resetProgress = useCallback(() => {
    if (!window.confirm('¿Reiniciar todo tu progreso SRS?')) return
    setSrs({})
    saveSrs({})
  }, [])

  const dueItems = useMemo(() => getDueItems(srs), [srs])

  const openDueReview = useCallback(() => {
    const list = interleaveItems(getDueItems(srs))
    if (!list.length) {
      showToast('No tenés repasos vencidos ahora mismo')
      return
    }
    playBreeze()
    setReviewSession({ title: 'Repaso científico (SRS entrelazado)', items: list })
  }, [showToast, srs])

  const openLeechReview = useCallback(() => {
    const list = getLeechItems(srs)
    if (!list.length) {
      showToast('Sin ítems difíciles por ahora')
      return
    }
    playBreeze()
    setReviewSession({ title: 'Entrenamiento de ítems difíciles (≥3 fallos)', items: list })
  }, [showToast, srs])

  const openPlacement = useCallback(() => {
    playBreeze()
    setShowPlacement(true)
  }, [])

  const closePlacement = useCallback(() => {
    playSweep()
    setShowPlacement(false)
  }, [])

  const handlePlacementComplete = useCallback((result) => {
    setPlacement(result)
    savePlacement(result)
  }, [])

  const handleApplyPlacementLevel = useCallback(
    (level, presetId) => {
      handleSelectLevel(level)
      if (presetId) selectPreset(presetId)
      showToast(`Nivel ${level} aplicado con preset recomendado`)
    },
    [handleSelectLevel, selectPreset, showToast],
  )

  const handleExamCompleted = useCallback(
    (examResult) => {
      if (examResult.empty) {
        showToast('Entrega vacía: no suma XP ni aprobación.')
        return
      }
      const freshStreak = logActivity(5)
      const hasBand = typeof examResult.overallBand === 'number'
      const passed = Boolean(examResult.passed && hasBand)
      const xp = passed ? 100 : hasBand ? 40 : 20
      const bandLabel = hasBand ? ` · Band ${examResult.overallBand.toFixed(1)}` : ''
      dispatchGame(
        { type: 'exam:complete', xp, category: examResult.category || 'stage', empty: false },
        {
          streak: freshStreak,
          title: passed
            ? `¡Examen ${examResult.stage} aprobado!${bandLabel}`
            : `Examen ${examResult.stage} entregado${bandLabel}`,
        },
      )
      if (passed) {
        playCelebration()
        setConfettiKey((k) => k + 1)
      }
    },
    [dispatchGame, logActivity, showToast],
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    document.title = titleForTab(tab)
    const onPop = () => {
      const next = initialTabFromPath()
      setTabState(next)
      document.title = titleForTab(next)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [tab])

  useEffect(() => {
    const onCmdK = (ev) => {
      if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === 'k') {
        ev.preventDefault()
        setCmdkOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onCmdK)
    return () => window.removeEventListener('keydown', onCmdK)
  }, [])

  const comboCount =
    matrix.subjects.length *
    matrix.patterns.length *
    matrix.actions.length *
    (matrix.polarities?.length || 1)

  return (
    <div className="app">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>
      <header className="topbar topbar-stacked">
        <div className="topbar-row">
          <div className="brand">
            <div className="brand-mark brand-mark-studio" aria-hidden="true">
              <span className="bm-bar bm-s" />
              <span className="bm-bar bm-m" />
              <span className="bm-bar bm-a" />
            </div>
            <div>
              <h1>
                Janulus <span className="brand-badge">STUDIO</span>
              </h1>
              <p className="brand-sub">Tu dojo diario de inglés · A1 → C1</p>
            </div>
          </div>

          <div className="topbar-controls">
            <button
              type="button"
              className="hud-pill hud-cmdk"
              onClick={() => setCmdkOpen(true)}
              aria-label="Abrir paleta de comandos (Cmd+K)"
              title="Buscar secciones, presets, temas o acciones (⌘K / Ctrl+K)"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <kbd className="hud-cmdk-kbd">⌘K</kbd>
            </button>
            <FocusTimerPill
              onComplete={(mins) =>
                showToast(`Bloque de ${mins} min listo · Descansá 2–5 min`)
              }
            />
            <DopamineHud
              game={game}
              streak={streak}
              soundEnabled={game.soundEnabled !== false}
              onToggleSound={handleToggleSound}
              onOpenProgress={() => setTab('progress')}
              pulseKey={hudPulse}
            />
          </div>
        </div>

        <GooeyNav
          items={TABS}
          activeIndex={TABS.findIndex(
            (t) =>
              t.id ===
              (tab === 'matrix' ? 'practice' : tab === 'docs' ? 'progress' : tab),
          )}
          onChange={(index) => {
            playTab()
            setTab(TABS[index].id)
          }}
          theme="light"
          size="sm"
          color="#1a1613"
          activeTextColor="#faf6ef"
          colors={['#b83d22', '#145b7a', '#1c6b4b']}
          particleCount={14}
          spread={48}
          gooeyness={0.55}
          wobble={0.45}
        />
      </header>

      {(engine.error || curriculumError) && (
        <div className="banner banner-error" role="alert">
          <strong>Error:</strong> {engine.error || curriculumError}
        </div>
      )}

      {!engine.ready && !engine.error && (
        <div className="banner">Cargando motor Blood…</div>
      )}

      {engine.truncated && (
        <div className="banner">
          Matriz truncada a {phrases.length} de {engine.totalPossible} combinaciones (tope de rendimiento del motor Blood).
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <AutoCoachCard
        enabled={autoCoach.enabled}
        status={autoCoach.status}
        review={autoCoach.review}
        visible={autoCoach.visible}
        speech={speech}
        onToggleEnabled={autoCoach.toggleEnabled}
        onDismiss={autoCoach.dismiss}
      />

      <main id="main-content" tabIndex={-1} className="content">
        {tab === 'today' && (
          <TodayView
            curriculum={curriculum}
            activeLevel={activeLevel}
            onSelectLevel={handleSelectLevel}
            lastTopicId={lastTopicId}
            srs={srs}
            dueItems={dueItems}
            coachState={coachState}
            game={game}
            strandsState={strandsState}
            streak={streak}
            placement={placement}
            onToggleBlock={handleToggleBlock}
            onChangeSessionMode={handleChangeSessionMode}
            onClaimQuest={handleClaimQuest}
            onClaimChest={handleClaimChest}
            onSaveBriefing={handleSaveBriefing}
            onNavigate={setTab}
            onOpenReviewQueue={openDueReview}
            onOpenPlacement={openPlacement}
            onOpenStudy={handleOpenStudy}
            onOpenPractice={() => setTab('practice')}
            onOpenListening={() => setTab('listening')}
            onOpenSpeaking={() => setTab('speaking')}
          />
        )}
        {tab === 'practice' && (
          <PracticeView
            phrases={phrases}
            matrix={matrix}
            srs={srs}
            game={game}
            dueTotalGlobal={dueItems.length}
            onOpenReviewQueue={openDueReview}
            onSelectPreset={selectPreset}
            onTogglePolarity={togglePolarity}
            onGradePhrase={handleGradePhrase}
            onOpenStudy={handleOpenStudy}
            onModeChange={setPracticeMode}
            onMistake={autoCoach.reportMistake}
            onOpenMatrix={() => setTab('matrix')}
            speech={speech}
          />
        )}
        {tab === 'listening' && (
          <ListeningView
            phrases={phrases}
            activeLevel={activeLevel}
            srs={srs}
            speech={speech}
            onGradeItem={handleGradeItem}
            onEnrollSrs={handleEnrollSrs}
            onAddToMatrix={handleAddChunkToMatrix}
            onModeChange={setListeningMode}
            onMistake={autoCoach.reportMistake}
          />
        )}
        {tab === 'speaking' && (
          <SpeakingView
            activeLevel={activeLevel}
            matrix={matrix}
            curriculum={curriculum}
            lastTopicId={lastTopicId}
            srs={srs}
            strandsState={strandsState}
            coachState={coachState}
            game={game}
            streak={streak}
            placement={placement}
            speech={speech}
            onEnrollSrs={handleEnrollSrs}
            onAddToMatrix={handleAddChunkToMatrix}
            onSpeakingEvent={handleSpeakingEvent}
            onModeChange={setSpeakingMode}
          />
        )}
        {tab === 'study' && (
          <StudyView
            curriculum={curriculum}
            activeLevel={activeLevel}
            onSelectLevel={handleSelectLevel}
            selectedTopicId={lastTopicId}
            onSelectTopic={handleSelectTopic}
            srs={srs}
            speech={speech}
            onGradeItem={handleGradeItem}
            onEnrollSrs={handleEnrollSrs}
            onAddToMatrix={handleAddChunkToMatrix}
            onOpenPreset={handleOpenPreset}
            onSubtabChange={setStudySubtab}
            onMistake={autoCoach.reportMistake}
          />
        )}
        {tab === 'exams' && (
          <ExamsView
            speech={speech}
            onExamCompleted={handleExamCompleted}
            onActivityChange={setExamActivity}
            onSaveErrorSrs={(corr) => {
              const norm = String(corr.better || '').trim().toLowerCase().replace(/\s+/g, ' ')
              let hash = 0
              for (let i = 0; i < norm.length; i += 1) hash = (hash * 31 + norm.charCodeAt(i)) >>> 0
              handleEnrollSrs(
                `speaking:exam-${hash.toString(36)}`,
                'speaking',
                {
                  level: corr.level || 'IELTS',
                  prompt: corr.original || 'Error detectado en examen IELTS',
                  text: corr.better,
                  whyEs: corr.whyEs || '',
                },
              )
            }}
          />
        )}
        {tab === 'matrix' && (
          <MatrixView
            matrix={matrix}
            onChange={updateMatrix}
            onSelectPreset={selectPreset}
            comboCount={comboCount}
            phraseCount={phrases.length}
            onReset={resetMatrix}
            onBackToPractice={() => setTab('practice')}
          />
        )}
        {tab === 'progress' && (
          <ProgressView
            phrases={phrases}
            activeLevel={activeLevel}
            srs={srs}
            coachState={coachState}
            game={game}
            strandsState={strandsState}
            streak={streak}
            placement={placement}
            speech={speech}
            onEnrollSrs={handleEnrollSrs}
            onAddToMatrix={handleAddChunkToMatrix}
            onNavigate={setTab}
            onOpenPlacement={openPlacement}
            onOpenLeeches={openLeechReview}
            onResetProgress={resetProgress}
          />
        )}
        {tab === 'docs' && (
          <DocsView
            onNavigate={setTab}
            onOpenPlacement={openPlacement}
          />
        )}
      </main>

      <footer className="footer">
        <span>
          Método Janulus · Base A1→C1 ·{' '}
          <button
            type="button"
            className="link-btn small"
            onClick={() => setTab('docs')}
          >
            Documentación
          </button>
        </span>
        <span className="muted">
          Blood 0.0.25 (ABI v0.3 · Matriz + Diff LCS + SM-2) → WASM
          {engine.ms != null ? ` · motor: ${engine.ms.toFixed(1)} ms` : ''}
        </span>
      </footer>

      <FeedbackBanner banner={banner} onDismiss={() => setBanner(null)} />
      <CelebrationLayer
        confettiKey={confettiKey}
        pops={pops}
        modal={modal}
        onCloseModal={() => {
          playSweep()
          setModal(null)
        }}
      />

      {reviewSession && (
        <ReviewQueueModal
          items={reviewSession.items}
          phrases={phrases}
          title={reviewSession.title}
          speech={speech}
          onGradeItem={handleGradeItem}
          onMistake={autoCoach.reportMistake}
          onClose={() => {
            playSweep()
            setReviewSession(null)
          }}
        />
      )}

      {showPlacement && (
        <PlacementModal
          onComplete={handlePlacementComplete}
          onApplyLevel={handleApplyPlacementLevel}
          onClose={closePlacement}
        />
      )}

      {cmdkOpen && (
        <CommandPalette
          onClose={() => setCmdkOpen(false)}
          dueCount={dueItems.length}
          activeLevel={activeLevel}
          curriculum={curriculum}
          srs={srs}
          soundEnabled={game.soundEnabled !== false}
          autoReviewEnabled={autoCoach.enabled}
          onNavigate={setTab}
          onOpenPreset={handleOpenPreset}
          onOpenStudy={handleOpenStudy}
          onOpenDueReview={openDueReview}
          onOpenPlacement={openPlacement}
          onSelectLevel={handleSelectLevel}
          onToggleSound={handleToggleSound}
          onToggleAutoReview={autoCoach.toggleEnabled}
          onNotify={showToast}
        />
      )}
    </div>
  )
}
