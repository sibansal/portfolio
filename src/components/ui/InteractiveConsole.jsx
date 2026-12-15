import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Terminal as TerminalIcon,
  Maximize2,
  Minimize2,
  X,
  ExternalLink,
  CornerDownLeft,
  ChevronRight,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react'
import { projects } from '@/data/projects'
import { experiences } from '@/data/experience'
import { skillGroups } from '@/data/skills'
import { explorationAreas } from '@/data/areasOfExploration'
import { track } from '@/game/track'
import { getState as getGameState, setPref as setGamePref } from '@/game/store'
import { ACHIEVEMENTS, SECTIONS, levelFor } from '@/game/achievements'

const VIRTUAL_FILES = {
  'README.md': `# Simran Bansal — Portfolio CLI\nR&D-Focused Full-Stack Engineer building scalable AI-driven systems and automation infrastructure.\nRun 'help' to see all interactive commands.`,
  'about.txt': `Simran Bansal\nRole: SDE-III / R&D-Focused Full-Stack Engineer\nLocation: HSR Layout, Bangalore, India\nEducation: M.Tech & B.Tech in Computer Science\nFocus: Rapid prototyping, PoC engineering, AI products, automation infrastructure.`,
  'projects.json': JSON.stringify(
    projects.map(p => ({
      title: p.title,
      source: p.source,
      tech: p.tech,
      link: p.live_link || p.case_study_link || p.code_link,
    })),
    null,
    2
  ),
  'skills.txt': skillGroups.map(g => `[${g.title}] (${g.category}):\n  ${g.skills}`).join('\n\n'),
  'experience.log': experiences.map(e => `[${e.period}] ${e.role} @ ${e.company}\n  Focus: ${e.focus}\n  ${e.details}`).join('\n\n'),
  'contact.sh': `#!/bin/bash\nEMAIL="queries@sibansal.dev"\nGITHUB="https://github.com/sibansal"\nLINKEDIN="https://linkedin.com/in/sibansal"\nTOPMATE="https://topmate.io/sibansal"\necho "Feel free to reach out!"`,
}

const QUICK_COMMANDS = [
  'help',
  'projects',
  'skills',
  'experience',
  'about',
  'areas',
  'metrics',
  'contact',
  'achievements',
  'neofetch',
  'clear',
  'exit',
]

const THEMES = {
  teal: {
    name: 'Teal Modern',
    accent: 'text-accent-400',
    prompt: 'text-primary',
    border: 'border-accent-500/30',
    headerBg: 'bg-[#08151b]',
    bodyBg: 'bg-[#050e12]',
    highlight: 'text-teal-300',
  },
  matrix: {
    name: 'Matrix Green',
    accent: 'text-emerald-400',
    prompt: 'text-green-500',
    border: 'border-emerald-500/30',
    headerBg: 'bg-[#05140b]',
    bodyBg: 'bg-[#030d07]',
    highlight: 'text-green-300',
  },
  amber: {
    name: 'Amber Retro',
    accent: 'text-amber-400',
    prompt: 'text-amber-500',
    border: 'border-amber-500/30',
    headerBg: 'bg-[#171105]',
    bodyBg: 'bg-[#0d0903]',
    highlight: 'text-amber-300',
  },
}

export default function InteractiveConsole({ isOpen, onClose }) {
  const [history, setHistory] = useState([])
  const [inputVal, setInputVal] = useState('')
  const [cmdHistory, setCmdHistory] = useState([])
  const [historyPointer, setHistoryPointer] = useState(-1)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [themeKey, setThemeKey] = useState('teal')
  const [copiedIndex, setCopiedIndex] = useState(null)

  const terminalEndRef = useRef(null)
  const inputRef = useRef(null)
  const currentTheme = THEMES[themeKey] || THEMES.teal

  // Auto-scroll to bottom when new history arrives
  useEffect(() => {
    if (isOpen) {
      terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      // Auto-focus input
      setTimeout(() => inputRef.current?.focus(), 150)
    }
  }, [history, isOpen])

  // Handle keyboard shortcuts (Escape to close)
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.ctrlKey && e.key === 'l') {
        e.preventDefault()
        setHistory([])
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Initial welcome message when console opens for first time
  useEffect(() => {
    if (isOpen && history.length === 0) {
      setHistory([
        {
          id: 'welcome',
          type: 'system',
          content: (
            <div className="space-y-3 mb-2 font-mono">
              <div className="text-xs text-accent-400/80 leading-tight hidden sm:block whitespace-pre">
                {`   _____ _____ __  __ _____            _   _    ____ _     ___ 
  / ____|_   _|  \\/  |  __ \\     /\\   | \\ | |  / ___| |   |_ _|
 | (___   | | | \\  / | |__) |   /  \\  |  \\| | | |   | |    | | 
  \\___ \\  | | | |\\/| |  _  /   / /\\ \\ | . \` | | |   | |    | | 
  ____) |_| |_| |  | | | \\ \\  / ____ \\| |\\  | | |___| |___ | | 
 |_____/|_____|_|  |_|_|  \\_\\/_/    \\_\\_| \\_|  \\____|_____|___|`}
              </div>
              <div className="p-3 rounded-lg bg-white/5 border border-white/10 text-xs sm:text-sm space-y-1">
                <div className="flex items-center gap-2 text-white font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  SIMRAN BANSAL — R&D-Focused Full-Stack Engineer CLI [v3.0.0]
                </div>
                <div className="text-slate-400 text-xs">
                  Session: interactive-zsh | Host: portfolio.sibansal.dev | Target: ~/roles/rd-focused-engineer
                </div>
                <div className="text-slate-300 text-xs pt-1">
                  Type <span className="text-accent-300 font-bold bg-accent-500/20 px-1 py-0.5 rounded">help</span> or click any suggested pill below to explore projects, skills, experience, and contact.
                </div>
              </div>
            </div>
          ),
        },
      ])
    }
  }, [isOpen, history.length])

  // Execute command handler
  const executeCommand = (cmdRaw) => {
    const trimmed = cmdRaw.trim()
    if (!trimmed) return

    const args = trimmed.split(/\s+/)
    const command = args[0].toLowerCase()
    const param = args.slice(1).join(' ')
    track('console_cmd', { command })

    // Add to command history buffer for arrow-up / arrow-down
    setCmdHistory((prev) => [...prev, trimmed])
    setHistoryPointer(-1)

    let output = null

    switch (command) {
      case 'help':
      case '?':
      case 'commands':
        output = (
          <div className="space-y-3 font-mono text-xs sm:text-sm">
            <div className="text-accent-300 font-semibold border-b border-white/10 pb-1">
              Available Interactive Commands:
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
              <div>
                <span className="text-primary font-bold inline-block w-28">about</span>
                <span className="text-slate-300">Bio, location, current focus & background</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">projects</span>
                <span className="text-slate-300">List all projects with architecture & links</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">skills</span>
                <span className="text-slate-300">Technical stack breakdown across 5 categories</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">experience</span>
                <span className="text-slate-300">Career timeline (Neutrinos, Nokia, Freelance)</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">areas</span>
                <span className="text-slate-300">R&D & systems exploration domains</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">metrics</span>
                <span className="text-slate-300">Engineering impact metrics & quantitative stats</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">contact</span>
                <span className="text-slate-300">Email, LinkedIn, GitHub, Topmate consultation</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">blog</span>
                <span className="text-slate-300">Open tech blog (blog.sibansal.dev)</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">ls [dir]</span>
                <span className="text-slate-300">List virtual filesystem files</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">cat &lt;file&gt;</span>
                <span className="text-slate-300">Print contents of a virtual file</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">goto &lt;sec&gt;</span>
                <span className="text-slate-300">Scroll site to section (e.g. goto projects)</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">achievements</span>
                <span className="text-slate-300">Your XP, level & unlocked achievements</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">doodle</span>
                <span className="text-slate-300">Bring back the doodle companion</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">neofetch</span>
                <span className="text-slate-300">Display developer system specs & ASCII badge</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">theme &lt;name&gt;</span>
                <span className="text-slate-300">Change theme: teal | matrix | amber</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">clear / cls</span>
                <span className="text-slate-300">Clear terminal screen</span>
              </div>
              <div>
                <span className="text-primary font-bold inline-block w-28">exit / quit</span>
                <span className="text-slate-300">Close interactive console</span>
              </div>
            </div>
          </div>
        )
        break

      case 'about':
      case 'whoami':
      case 'bio':
        output = (
          <div className="space-y-3 font-mono text-xs sm:text-sm">
            <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="text-white font-bold text-base flex items-center gap-2">
                <span className="text-primary">Simran Bansal</span>
                <span className="text-xs font-normal text-slate-400">· SDE-III / R&D-Focused Full-Stack Engineer</span>
              </div>
              <p className="text-slate-300 leading-relaxed">
                Building AI products, automation infrastructure, and scalable systems through rapid prototyping,
                technical exploration, and engineering experimentation.
              </p>
              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-400 border-t border-slate-800">
                <div><span className="text-slate-200 font-semibold">Location:</span> HSR Layout, Bangalore, India</div>
                <div><span className="text-slate-200 font-semibold">Education:</span> M.Tech & B.Tech in Computer Science</div>
                <div><span className="text-slate-200 font-semibold">Current Role:</span> SDE-III at Neutrinos</div>
                <div><span className="text-slate-200 font-semibold">Philosophy:</span> Write code, stress-test, measure, document</div>
              </div>
            </div>
          </div>
        )
        break

      case 'projects':
      case 'work':
      case 'proj':
        output = (
          <div className="space-y-4 font-mono text-xs sm:text-sm">
            <div className="text-accent-300 font-semibold flex items-center justify-between border-b border-white/10 pb-1">
              <span>Selected Engineering Projects ({projects.length})</span>
              <span className="text-xs text-slate-500 font-normal">Click links to view code / demos</span>
            </div>
            <div className="space-y-3">
              {projects.map((proj, idx) => (
                <div key={idx} className="p-3.5 rounded-lg bg-slate-900/70 border border-slate-800/90 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-white font-bold text-sm sm:text-base">
                      {idx + 1}. {proj.title}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded font-mono ${proj.source === 'Open Source'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        : 'bg-primary/10 text-primary border border-primary/30'
                      }`}>
                      {proj.source}
                    </span>
                  </div>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">{proj.desc}</p>

                  {/* Tech stack */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {proj.tech.map((t, ti) => (
                      <span key={ti} className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {t}
                      </span>
                    ))}
                  </div>

                  {/* Problem & Approach */}
                  <div className="text-xs text-slate-400 pt-1 space-y-1">
                    <div><span className="text-slate-200 font-semibold">Approach:</span> {proj.approach}</div>
                  </div>

                  {/* Links */}
                  <div className="flex flex-wrap gap-3 pt-2 text-xs">
                    {proj.live_link && (
                      <a
                        href={proj.live_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:text-white underline underline-offset-2"
                      >
                        Live Demo <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {proj.code_link && (
                      <a
                        href={proj.code_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-accent-300 hover:text-white underline underline-offset-2"
                      >
                        Source Code <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {proj.case_study_link && (
                      <a
                        href={proj.case_study_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-amber-400 hover:text-white underline underline-offset-2"
                      >
                        Case Study <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {proj.releases_link && (
                      <a
                        href={proj.releases_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-400 hover:text-white underline underline-offset-2"
                      >
                        Releases <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
        break

      case 'skills':
      case 'tech':
      case 'stack':
        output = (
          <div className="space-y-3 font-mono text-xs sm:text-sm">
            <div className="text-accent-300 font-semibold border-b border-white/10 pb-1">
              Technical Skill Matrix ({skillGroups.length} Domains)
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {skillGroups.map((group, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-white font-bold text-sm">{group.title}</span>
                    <span className="text-xs text-primary">{group.category}</span>
                  </div>
                  <div className="text-slate-300 text-xs flex flex-wrap gap-1.5">
                    {group.skills.split(', ').map((s, si) => (
                      <span key={si} className="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/80 text-slate-200">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
        break

      case 'experience':
      case 'exp':
      case 'career':
      case 'history':
        output = (
          <div className="space-y-3 font-mono text-xs sm:text-sm">
            <div className="text-accent-300 font-semibold border-b border-white/10 pb-1">
              Career Timeline & Production Impact
            </div>
            <div className="space-y-3">
              {experiences.map((exp, idx) => (
                <div key={idx} className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="text-white font-bold text-sm">
                      {exp.role} <span className="text-primary font-normal">@ {exp.company}</span>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-accent-300 border border-slate-700">
                      {exp.period}
                    </span>
                  </div>
                  <div className="text-xs text-emerald-400 font-semibold">
                    Focus: {exp.focus}
                  </div>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">{exp.details}</p>
                </div>
              ))}
            </div>
          </div>
        )
        break

      case 'areas':
      case 'exploration':
        output = (
          <div className="space-y-3 font-mono text-xs sm:text-sm">
            <div className="text-accent-300 font-semibold border-b border-white/10 pb-1">
              Core R&D Areas of Exploration
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {explorationAreas.map((area, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
                  <div className="text-white font-bold text-xs sm:text-sm flex items-center gap-1.5">
                    <span className="text-primary font-mono">{idx + 1}.</span> {area.title}
                  </div>
                  <p className="text-slate-400 text-xs leading-relaxed">{area.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )
        break

      case 'metrics':
      case 'stats':
        output = (
          <div className="space-y-3 font-mono text-xs sm:text-sm">
            <div className="text-accent-300 font-semibold border-b border-white/10 pb-1">
              Key Engineering Impact Metrics
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800">
                <div className="text-3xl font-black text-white">80%</div>
                <div className="text-xs text-slate-400 mt-1">Reduced reporting turnaround at Nokia via automated ETL pipelines</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800">
                <div className="text-3xl font-black text-primary">40%</div>
                <div className="text-xs text-slate-400 mt-1">Improved page performance & load times across freelance client products</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800">
                <div className="text-3xl font-black text-emerald-400">10+</div>
                <div className="text-xs text-slate-400 mt-1">Containerized analytics & database deployments on Kubernetes / Docker</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800">
                <div className="text-3xl font-black text-accent-300">30%</div>
                <div className="text-xs text-slate-400 mt-1">Faster frontend delivery cycles through modular reusable architecture</div>
              </div>
            </div>
          </div>
        )
        break

      case 'contact':
      case 'reach':
      case 'socials':
        output = (
          <div className="space-y-3 font-mono text-xs sm:text-sm">
            <div className="text-accent-300 font-semibold border-b border-white/10 pb-1">
              Contact & Connect
            </div>
            <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-300">
                <span className="text-slate-400">Email:</span>
                <a
                  href="mailto:queries@sibansal.dev"
                  className="text-primary hover:text-white underline underline-offset-2 flex items-center gap-1"
                >
                  queries@sibansal.dev <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-300">
                <span className="text-slate-400">GitHub:</span>
                <a
                  href="https://github.com/sibansal"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:text-white underline underline-offset-2 flex items-center gap-1"
                >
                  github.com/sibansal <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-300">
                <span className="text-slate-400">LinkedIn:</span>
                <a
                  href="https://linkedin.com/in/sibansal"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:text-white underline underline-offset-2 flex items-center gap-1"
                >
                  linkedin.com/in/sibansal <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-300">
                <span className="text-slate-400">Telegram:</span>
                <a
                  href="https://t.me/sibansal"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:text-white underline underline-offset-2 flex items-center gap-1"
                >
                  t.me/sibansal <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-300">
                <span className="text-slate-400">1:1 Consultation (Topmate):</span>
                <a
                  href="https://topmate.io/sibansal"
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 hover:text-white underline underline-offset-2 flex items-center gap-1"
                >
                  topmate.io/sibansal <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="pt-2 border-t border-slate-800 text-xs text-slate-400 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Status: Available for full-time engineering & R&D roles, advisory & prototyping.
              </div>
            </div>
          </div>
        )
        break

      case 'blog':
        window.open('https://blog.sibansal.dev', '_blank')
        output = (
          <div className="font-mono text-xs sm:text-sm text-slate-300">
            Opened <a href="https://blog.sibansal.dev" target="_blank" rel="noreferrer" className="text-primary underline">https://blog.sibansal.dev</a> in a new tab.
          </div>
        )
        break

      case 'playground':
        window.open('https://playground.sibansal.dev', '_blank')
        output = (
          <div className="font-mono text-xs sm:text-sm text-slate-300">
            Opened <a href="https://playground.sibansal.dev" target="_blank" rel="noreferrer" className="text-primary underline">https://playground.sibansal.dev</a> in a new tab.
          </div>
        )
        break

      case 'ls':
      case 'dir':
        output = (
          <div className="font-mono text-xs sm:text-sm space-y-1.5">
            <div className="text-slate-400 text-xs">Directory listing of ~:</div>
            <div className="flex flex-wrap gap-4 text-primary font-bold">
              {Object.keys(VIRTUAL_FILES).map((fileName) => (
                <span
                  key={fileName}
                  onClick={() => executeCommand(`cat ${fileName}`)}
                  className="hover:underline cursor-pointer hover:text-white flex items-center gap-1"
                >
                  {fileName}
                </span>
              ))}
            </div>
            <div className="text-slate-500 text-xs pt-1">
              Tip: click any file or type `cat &lt;file&gt;` to read it.
            </div>
          </div>
        )
        break

      case 'cat':
        if (!param) {
          output = <div className="text-amber-400 font-mono text-xs">Usage: cat &lt;filename&gt; (try: cat README.md)</div>
        } else if (VIRTUAL_FILES[param]) {
          output = (
            <div className="p-3 rounded-lg bg-black/40 border border-white/10 font-mono text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
              {VIRTUAL_FILES[param]}
            </div>
          )
        } else {
          output = <div className="text-rose-400 font-mono text-xs">cat: {param}: No such file. Type `ls` to list available files.</div>
        }
        break

      case 'goto':
      case 'jump':
      case 'scroll': {
        const sec = param.replace(/^#/, '').toLowerCase()
        const validSections = ['home', 'projects', 'experience', 'skills', 'about', 'contact', 'companies']
        if (validSections.includes(sec)) {
          const el = document.getElementById(sec)
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' })
            output = (
              <div className="font-mono text-xs text-emerald-400">
                Navigated viewport to section #{sec}.
              </div>
            )
          } else {
            output = <div className="font-mono text-xs text-amber-400">Section #{sec} found in document.</div>
          }
        } else {
          output = (
            <div className="font-mono text-xs text-amber-400">
              Unknown section. Try: {validSections.map(s => `goto ${s}`).join(', ')}
            </div>
          )
        }
        break
      }

      case 'theme':
        if (THEMES[param.toLowerCase()]) {
          setThemeKey(param.toLowerCase())
          output = (
            <div className="font-mono text-xs text-emerald-400">
              Terminal theme switched to: {THEMES[param.toLowerCase()].name}
            </div>
          )
        } else {
          output = (
            <div className="font-mono text-xs text-amber-400">
              Usage: theme &lt;teal | matrix | amber&gt;
            </div>
          )
        }
        break

      case 'neofetch':
      case 'specs':
        output = (
          <div className="p-3.5 rounded-lg bg-black/40 border border-white/10 font-mono text-xs grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="text-primary font-bold whitespace-pre hidden sm:block leading-tight">
              {`       /\\
      /  \\
     / /\\ \\
    / /__\\ \\
   / /    \\ \\
  /_/      \\_\\`}
            </div>
            <div className="space-y-1 text-slate-300">
              <div><span className="text-primary font-bold">Host:</span> Simran Bansal [sibansal.dev]</div>
              <div><span className="text-primary font-bold">Title:</span> R&D-Focused Full-Stack Engineer</div>
              <div><span className="text-primary font-bold">OS:</span> PortfolioOS v3.0 (macOS/Darwin x86_64)</div>
              <div><span className="text-primary font-bold">Shell:</span> zsh 5.9 (interactive-console)</div>
              <div><span className="text-primary font-bold">Uptime:</span> 5+ Years Production Engineering</div>
              <div><span className="text-primary font-bold">Focus:</span> PoC / R&D / AI / Automation / Infra</div>
              <div><span className="text-primary font-bold">Terminal Theme:</span> {currentTheme.name}</div>
              <div className="pt-2 flex gap-1">
                <span className="w-3 h-3 rounded bg-red-500 inline-block" />
                <span className="w-3 h-3 rounded bg-yellow-500 inline-block" />
                <span className="w-3 h-3 rounded bg-green-500 inline-block" />
                <span className="w-3 h-3 rounded bg-cyan-500 inline-block" />
                <span className="w-3 h-3 rounded bg-blue-500 inline-block" />
                <span className="w-3 h-3 rounded bg-purple-500 inline-block" />
              </div>
            </div>
          </div>
        )
        break

      case 'clear':
      case 'cls':
        setHistory([])
        setInputVal('')
        return

      case 'exit':
      case 'quit':
      case 'close':
      case 'q':
        onClose()
        return

      case 'date':
        output = <div className="font-mono text-xs text-slate-300">{new Date().toString()}</div>
        break

      case 'echo':
        output = <div className="font-mono text-xs text-slate-300">{param}</div>
        break

      case 'sudo':
        output = (
          <div className="font-mono text-xs text-rose-400">
            Permission denied: user is not in the sudoers file. This incident will be reported to Simran.
          </div>
        )
        break

      case 'pwd':
        output = <div className="font-mono text-xs text-slate-300">/Users/simran/roles/rd-focused-engineer</div>
        break

      case 'history':
        output = (
          <div className="font-mono text-xs space-y-1 text-slate-300">
            {cmdHistory.map((cmd, i) => (
              <div key={i}><span className="text-slate-500">{i + 1}</span> {cmd}</div>
            ))}
          </div>
        )
        break

      case 'achievements':
      case 'xp':
      case 'trophies': {
        const g = getGameState()
        const lv = levelFor(g.xp)
        output = (
          <div className="space-y-2 font-mono text-xs sm:text-sm">
            <div className="text-accent-300 font-semibold border-b border-white/10 pb-1">
              Lv{lv.level} {lv.name} · {g.xp} XP{lv.next ? ` · next level at ${lv.next} XP` : ' · max level'}
            </div>
            <div className="text-slate-400 text-xs">
              Sections explored: {g.sections.length}/{SECTIONS.length}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
              {ACHIEVEMENTS.map((a) => {
                const got = Boolean(g.unlocked[a.id])
                const hidden = a.secret && !got
                return (
                  <div key={a.id} className={got ? 'text-emerald-400' : 'text-slate-500'}>
                    [{got ? 'x' : ' '}] {hidden ? '??? (secret)' : a.name}{' '}
                    <span className="text-slate-500">+{a.xp}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )
        break
      }

      case 'doodle':
        setGamePref({ minimized: false })
        output = <div className="font-mono text-xs text-emerald-400">Doodle is back in the bottom-right corner. Go poke it.</div>
        break

      default:
        output = (
          <div className="font-mono text-xs text-rose-400">
            command not found: <span className="text-white font-bold">{command}</span>. Type <span className="text-primary font-bold cursor-pointer underline" onClick={() => executeCommand('help')}>help</span> for available commands.
          </div>
        )
        break
    }

    setHistory((prev) => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        type: 'user',
        command: trimmed,
        content: output,
      },
    ])
    setInputVal('')
  }

  // Handle form submission
  const handleSubmit = (e) => {
    e.preventDefault()
    executeCommand(inputVal)
  }

  // Handle history navigation (Arrow Up / Arrow Down) & Tab completion
  const handleInputKeyDown = (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (cmdHistory.length === 0) return
      const nextIndex = historyPointer === -1 ? cmdHistory.length - 1 : Math.max(0, historyPointer - 1)
      setHistoryPointer(nextIndex)
      setInputVal(cmdHistory[nextIndex] || '')
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (historyPointer === -1) return
      const nextIndex = historyPointer + 1
      if (nextIndex >= cmdHistory.length) {
        setHistoryPointer(-1)
        setInputVal('')
      } else {
        setHistoryPointer(nextIndex)
        setInputVal(cmdHistory[nextIndex] || '')
      }
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const current = inputVal.toLowerCase().trim()
      if (!current) return
      const matched = QUICK_COMMANDS.find((cmd) => cmd.startsWith(current))
      if (matched) {
        setInputVal(matched)
      }
    }
  }

  // Copy output text
  const copyOutput = (index, text) => {
    navigator.clipboard?.writeText(typeof text === 'string' ? text : 'Copied command output')
    setCopiedIndex(index)
    setTimeout(() => setCopiedIndex(null), 1500)
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md">
        {/* Terminal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className={`flex flex-col rounded-2xl overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.85)] border ${currentTheme.border
            } ${isFullscreen
              ? 'fixed inset-2 sm:inset-4 z-50'
              : 'w-full max-w-4xl h-[86vh] max-h-[780px]'
            } ${currentTheme.bodyBg} text-slate-200`}
          onClick={() => inputRef.current?.focus()}
        >
          {/* Header Bar */}
          <div
            className={`flex items-center justify-between px-4 py-3 border-b border-white/10 ${currentTheme.headerBg} select-none`}
          >
            {/* Window Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close terminal"
                className="w-3 h-3 rounded-full bg-rose-500 hover:bg-rose-600 transition-colors flex items-center justify-center group"
                title="Close (ESC)"
              >
                <X className="w-2 h-2 text-rose-950 opacity-0 group-hover:opacity-100" />
              </button>
              <button
                type="button"
                onClick={() => setHistory([])}
                aria-label="Clear terminal"
                className="w-3 h-3 rounded-full bg-amber-500 hover:bg-amber-600 transition-colors flex items-center justify-center group"
                title="Clear terminal"
              >
                <RotateCcw className="w-2 h-2 text-amber-950 opacity-0 group-hover:opacity-100" />
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                aria-label="Toggle fullscreen"
                className="w-3 h-3 rounded-full bg-emerald-500 hover:bg-emerald-600 transition-colors flex items-center justify-center group"
                title="Toggle fullscreen"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-2 h-2 text-emerald-950 opacity-0 group-hover:opacity-100" />
                ) : (
                  <Maximize2 className="w-2 h-2 text-emerald-950 opacity-0 group-hover:opacity-100" />
                )}
              </button>
            </div>

            {/* Window Title */}
            <div className="flex items-center gap-2 font-mono text-xs text-slate-300 truncate max-w-[60%] sm:max-w-md">
              <TerminalIcon className={`w-3.5 h-3.5 ${currentTheme.prompt}`} />
              <span className="truncate">simran@portfolio-v3: ~/roles/rd-focused-engineer</span>
            </div>

            {/* Right actions */}
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-400 border border-white/10">
                ESC to exit
              </span>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Command Suggestion Bar */}
          <div className="flex items-center gap-1.5 px-3 py-2 bg-black/40 border-b border-white/5 overflow-x-auto no-scrollbar select-none">
            <span className="text-[11px] font-mono text-slate-500 shrink-0 mr-1 flex items-center gap-1">
              <ChevronRight className="w-3 h-3 text-primary" /> Quick:
            </span>
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  executeCommand(cmd)
                }}
                className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-white/5 hover:bg-primary/20 text-slate-300 hover:text-white border border-white/10 hover:border-primary/40 shrink-0 transition-colors"
              >
                {cmd}
              </button>
            ))}
          </div>

          {/* Terminal Body */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 font-mono text-sm">
            {history.map((entry, index) => (
              <div key={entry.id || index} className="space-y-1.5">
                {entry.type === 'user' && (
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-emerald-400">guest@sibansal.dev</span>
                      <span className="text-slate-500">:</span>
                      <span className={currentTheme.prompt}>~/roles/rd-focused-engineer$</span>
                      <span className="text-white font-semibold">{entry.command}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        copyOutput(index, entry.command)
                      }}
                      className="text-slate-600 hover:text-slate-400 p-1 transition-colors"
                      title="Copy command"
                    >
                      {copiedIndex === index ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                )}
                {entry.content && <div className="mt-1">{entry.content}</div>}
              </div>
            ))}

            {/* Prompt Input Line */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-1 font-mono text-xs sm:text-sm">
              <span className="text-emerald-400 shrink-0">guest@sibansal.dev</span>
              <span className="text-slate-500 shrink-0">:</span>
              <span className={`${currentTheme.prompt} shrink-0`}>~$</span>
              <div className="relative flex-1 flex items-center">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="type a command... (e.g. projects, skills, about)"
                  className="w-full bg-transparent text-white font-mono text-xs sm:text-sm focus:outline-none placeholder:text-slate-600 caret-accent-400"
                  autoFocus
                />
              </div>
              <button
                type="submit"
                className="p-1 rounded bg-white/5 hover:bg-primary/20 text-slate-400 hover:text-primary transition-colors shrink-0"
                title="Run command"
              >
                <CornerDownLeft className="w-3.5 h-3.5" />
              </button>
            </form>

            <div ref={terminalEndRef} />
          </div>

          {/* Footer Bar */}
          <div className="px-4 py-2 border-t border-white/5 bg-black/60 flex items-center justify-between text-[11px] font-mono text-slate-500">
            <div className="flex items-center gap-3">
              <span>TAB to autocomplete</span>
              <span className="hidden sm:inline">↑↓ history</span>
              <span className="hidden md:inline">Ctrl+L to clear</span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
