import React, { useState, useEffect } from 'react'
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
import InteractiveConsole from '@/components/ui/InteractiveConsole'

export default function App() {
  const [isConsoleOpen, setIsConsoleOpen] = useState(false)

  // Listen for ` or ~ key to toggle the console
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't toggle if user is typing in another input/textarea
      const tag = e.target.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea') return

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
      <Navbar onOpenConsole={() => setIsConsoleOpen(true)} />
      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-5 sm:pt-10 scroll-mt-10">
        <main>
          <Hero onOpenConsole={() => setIsConsoleOpen(true)} />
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
      <InteractiveConsole
        isOpen={isConsoleOpen}
        onClose={() => setIsConsoleOpen(false)}
      />
    </div>
  )
}