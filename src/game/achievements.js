export const SECTIONS = ['home', 'exploration', 'projects', 'experience', 'skills', 'about', 'contact']
export const SECTION_XP = 5

export const ACHIEVEMENTS = [
  { id: 'hello_world', name: 'Hello, World', desc: 'Landed on the portfolio', xp: 10 },
  { id: 'first_poke', name: 'Poke', desc: 'Poked the doodle', xp: 10 },
  { id: 'persistent', name: 'Persistent', desc: 'Poked the doodle 10 times', xp: 25 },
  { id: 'cartographer', name: 'Cartographer', desc: 'Explored every section', xp: 40 },
  { id: 'shell_access', name: 'Shell Access', desc: 'Opened the terminal', xp: 20 },
  { id: 'rtfm', name: 'RTFM', desc: 'Ran `help` in the terminal', xp: 10 },
  { id: 'power_user', name: 'Power User', desc: 'Ran 5 different terminal commands', xp: 30 },
  { id: 'deep_dive', name: 'Deep Dive', desc: 'Loaded every project', xp: 15 },
  { id: 'bookworm', name: 'Bookworm', desc: 'Opened the blog', xp: 15 },
  { id: 'networker', name: 'Networker', desc: 'Visited a social profile', xp: 15 },
  { id: 'say_hi', name: 'Say Hi', desc: 'Reached out by email or booked a call', xp: 30 },
  { id: 'cheat_code', name: 'Cheat Code', desc: 'Found the secret combo', xp: 50, secret: true },
  { id: 'night_owl', name: 'Night Owl', desc: 'Visited between midnight and 5 AM', xp: 15, secret: true },
  { id: 'completionist', name: 'Completionist', desc: 'Unlocked every other achievement', xp: 100 },
]

export const LEVELS = [
  { xp: 0, name: 'Visitor' },
  { xp: 40, name: 'Explorer' },
  { xp: 100, name: 'Debugger' },
  { xp: 180, name: 'Hacker' },
  { xp: 280, name: 'Architect' },
  { xp: 400, name: 'Legend' },
]

export function levelFor(xp) {
  let i = 0
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++
  const cur = LEVELS[i]
  const next = LEVELS[i + 1]
  return {
    level: i + 1,
    name: cur.name,
    next: next ? next.xp : null,
    progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1,
  }
}
