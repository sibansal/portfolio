// Placeholder shown while the console chunk downloads; mirrors the terminal window shape.
export default function ConsoleSkeleton() {
  const lines = ['w-2/3', 'w-1/2', 'w-5/6', 'w-1/3', 'w-3/4']
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md" role="status" aria-label="Loading terminal">
      <div className="flex flex-col w-full max-w-4xl h-[86vh] max-h-[780px] rounded-2xl overflow-hidden border border-accent-500/30 bg-[#050e12]">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-white/10 bg-[#08151b]">
          <span className="w-3 h-3 rounded-full bg-rose-500/60" />
          <span className="w-3 h-3 rounded-full bg-amber-500/60" />
          <span className="w-3 h-3 rounded-full bg-emerald-500/60" />
          <span className="skeleton h-3 w-40 rounded ml-3" />
        </div>
        <div className="flex-1 p-5 space-y-3">
          <div className="skeleton h-20 rounded-lg" />
          {lines.map((w, i) => (
            <div key={i} className={`skeleton h-3.5 rounded ${w}`} />
          ))}
        </div>
        <div className="px-4 py-3 border-t border-white/5 bg-black/60">
          <div className="skeleton h-4 w-1/2 rounded" />
        </div>
      </div>
    </div>
  )
}
