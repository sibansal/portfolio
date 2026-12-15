// Tiny event bridge kept in the main bundle. The game layer loads later (on idle),
// so events fired before it connects are queued and replayed.
const queue = []
let sink = null

export function track(type, data) {
  if (sink) sink(type, data)
  else if (queue.length < 100) queue.push([type, data])
}

export function connect(fn) {
  sink = fn
  queue.splice(0).forEach(([type, data]) => fn(type, data))
  return () => {
    if (sink === fn) sink = null
  }
}
