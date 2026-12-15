import { useSyncExternalStore } from 'react'
import { ACHIEVEMENTS, SECTIONS, SECTION_XP, levelFor } from './achievements'

const KEY = 'sb-portfolio-game-v1'
const fresh = () => ({ xp: 0, unlocked: {}, pokes: 0, commands: [], sections: [], minimized: false, party: false })

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return saved && typeof saved.xp === 'number' ? { ...fresh(), ...saved } : fresh()
  } catch {
    return fresh()
  }
}

let state = load()
const listeners = new Set()
const notifyListeners = new Set()

function commit(next) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // storage full or disabled: progress just won't persist
  }
  listeners.forEach((l) => l())
}

export const getState = () => state
export const subscribe = (l) => (listeners.add(l), () => listeners.delete(l))
export const onNotify = (l) => (notifyListeners.add(l), () => notifyListeners.delete(l))
export const useGame = () => useSyncExternalStore(subscribe, getState, getState)

export function setPref(patch) {
  commit({ ...state, ...patch })
}

export function resetProgress() {
  commit({ ...fresh(), minimized: state.minimized })
}

// Apply an event; returns nothing, emits notifications (xp / achievement / level).
export function handleEvent(type, data = {}) {
  const next = { ...state, unlocked: { ...state.unlocked } }
  const notes = []
  const startLevel = levelFor(state.xp).level

  const unlock = (id) => {
    if (next.unlocked[id]) return
    const a = ACHIEVEMENTS.find((x) => x.id === id)
    next.unlocked[id] = Date.now()
    next.xp += a.xp
    notes.push({ kind: 'achievement', achievement: a })
  }

  switch (type) {
    case 'visit':
      unlock('hello_world')
      if (new Date().getHours() < 5) unlock('night_owl')
      break
    case 'section':
      if (SECTIONS.includes(data.id) && !next.sections.includes(data.id)) {
        next.sections = [...next.sections, data.id]
        next.xp += SECTION_XP
        notes.push({ kind: 'xp', amount: SECTION_XP, section: data.id })
        if (SECTIONS.every((s) => next.sections.includes(s))) unlock('cartographer')
      }
      break
    case 'poke':
      next.pokes += 1
      unlock('first_poke')
      if (next.pokes >= 10) unlock('persistent')
      break
    case 'console_open':
      unlock('shell_access')
      break
    case 'console_cmd': {
      const cmd = String(data.command || '').toLowerCase()
      if (cmd && !next.commands.includes(cmd)) next.commands = [...next.commands, cmd].slice(-50)
      if (['help', '?', 'commands'].includes(cmd)) unlock('rtfm')
      if (next.commands.length >= 5) unlock('power_user')
      break
    }
    case 'projects_all':
      unlock('deep_dive')
      break
    case 'blog':
      unlock('bookworm')
      break
    case 'social':
      unlock('networker')
      break
    case 'reach_out':
      unlock('say_hi')
      break
    case 'cheat':
      next.party = !next.party
      unlock('cheat_code')
      notes.push({ kind: 'party', on: next.party })
      break
    default:
      return
  }

  if (ACHIEVEMENTS.every((a) => a.id === 'completionist' || next.unlocked[a.id])) unlock('completionist')

  const endLevel = levelFor(next.xp)
  if (endLevel.level > startLevel) notes.push({ kind: 'level', level: endLevel })

  if (next.xp !== state.xp || next.pokes !== state.pokes || next.party !== state.party || next.commands !== state.commands) {
    commit(next)
  }
  notes.forEach((n) => notifyListeners.forEach((l) => l(n)))
}
