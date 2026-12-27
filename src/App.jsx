import React, { useState, useEffect, lazy, Suspense } from 'react'
import Navbar from '@/components/sections/Navbar'
import Hero from '@/components/sections/Hero'
import Companies from '@/components/sections/Companies'
import AreasOfExploration from '@/components/sections/AreasOfExploration'
import Projects from '@/components/sections/Projects'
import HowIBuild from '@/components/sections/HowIBuild'
import Experience from '@/components/sections/Experience'
import Skills from '@/components/sections/Skills'
import About from '@/components/sections/About'
import Contact from '@/components/sections/Contact'
import Footer from '@/components/sections/Footer'
import BgGlow from '@/components/ui/BgGlow'
import ConsoleSkeleton from '@/components/ui/ConsoleSkeleton'
import { track } from '@/game/track'
import useWorldToggle from '@/world/useWorldToggle'

// Loaded on first open so the console stays out of the initial bundle
const InteractiveConsole = lazy(() => import('@/components/ui/InteractiveConsole'))
// Doodle + achievements load once the browser is idle, after first paint
const GameLayer = lazy(() => import('@/game/GameLayer'))
// The 3D world (and three.js) only downloads when someone opens it
const WorldMode = lazy(() => import('@/world/WorldMode'))

export default function App() {
  const [isConsoleOpen, setIsConsoleOpen] = useState(false)
  const [consoleLoaded, setConsoleLoaded] = useState(false)

  const [gameReady, setGameReady] = useState(false)
  const [isWorld, enterWorld, exitWorld] = useWorldToggle()

  useEffect(() => {
    if (isWorld) setIsConsoleOpen(false)
  }, [isWorld])

  useEffect(() => {
    if (isConsoleOpen) {
      setConsoleLoaded(true)
      track('console_open')
    }
  }, [isConsoleOpen])

  useEffect(() => {
    const start = () => setGameReady(true)
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(start, { timeout: 2500 })
      return () => window.cancelIdleCallback(id)
    }
    const t = setTimeout(start, 1200)
    return () => clearTimeout(t)
  }, [])

  // Listen for ` or ~ key to toggle the console
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't toggle if user is typing in another input/textarea
      const tag = e.target.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || window.location.hash === '#world') return

      if (e.key === '`' || e.key === '~') {
        e.preventDefault()
        setIsConsoleOpen((prev) => !prev)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg">
      <BgGlow />
      <Navbar onViewWorld={enterWorld} />
      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-5 sm:pt-10 scroll-mt-10">
        <main>
          <Hero onOpenConsole={() => setIsConsoleOpen(true)} onViewWorld={enterWorld} />
          <Companies />
          <AreasOfExploration />
          <Projects />
          <HowIBuild />
          <Experience />
          <Skills />
          <About />
          <Contact />
        </main>
        <Footer />
      </div>
      {consoleLoaded && (
        <Suspense fallback={isConsoleOpen ? <ConsoleSkeleton /> : null}>
          <InteractiveConsole
            isOpen={isConsoleOpen}
            onClose={() => setIsConsoleOpen(false)}
          />
        </Suspense>
      )}
      {isWorld && (
        <Suspense fallback={<div className="fixed inset-0 z-[100] bg-bg flex items-center justify-center text-sm font-mono text-accent-300">Loading world…</div>}>
          <WorldMode onExit={exitWorld} />
        </Suspense>
      )}
      {gameReady && (
        <Suspense fallback={null}>
          <GameLayer />
        </Suspense>
      )}
    </div>
  )
}