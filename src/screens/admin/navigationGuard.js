// HashRouter does not expose the data-router blocker. One shared adapter avoids
// nested sheets overwriting each other's guards and intercepts Back before React.
const managers = new WeakMap()

// Chrome calls window listeners in the order they were added, so this one must exist before the
// router starts listening. App.jsx imports this file for that reason.
let onPop = null
window.addEventListener('popstate', event => onPop?.(event))

export function navigationGuard(navigator) {
  if (managers.has(navigator)) return managers.get(navigator)
  const listeners = new Set()
  const base = Object.fromEntries(['push', 'replace', 'go'].map(key => [key, navigator[key]]))
  let bypass = false
  let allowPop = false
  let restoring = false
  let currentHash = window.location.hash
  let currentState = window.history.state
  const remember = () => { currentHash = window.location.hash; currentState = window.history.state }
  const execute = fn => { bypass = true; try { return fn() } finally { bypass = false } }
  const request = fn => {
    const ask = [...listeners].at(-1)
    if (!bypass && ask) ask(() => execute(fn))
    else fn()
  }
  for (const method of ['push', 'replace', 'go']) navigator[method] = (...args) => request(() => {
    if (method === 'go') allowPop = true
    const result = base[method].apply(navigator, args)
    if (method !== 'go') remember()
    return result
  })
  const pop = event => {
    if (allowPop || !listeners.size) { allowPop = false; remember(); return }
    event.stopImmediatePropagation()
    if (restoring) { restoring = false; return }
    const nextHash = window.location.hash
    const delta = Number(currentState?.idx) - Number(window.history.state?.idx)
    if (Number.isFinite(delta) && delta !== 0) {
      restoring = true
      window.history.go(delta)
      request(() => { allowPop = true; base.go.call(navigator, -delta) })
    } else {
      window.history.replaceState(currentState, '', currentHash || '#/')
      request(() => { base.push.call(navigator, nextHash.slice(1) || '/'); remember() })
    }
  }
  const unload = event => { if (listeners.size && !bypass) { event.preventDefault(); event.returnValue = '' } }
  onPop = pop
  window.addEventListener('beforeunload', unload)
  const manager = {
    execute,
    subscribe(ask) {
      listeners.add(ask)
      return () => {
        listeners.delete(ask)
        if (!listeners.size) {
          Object.assign(navigator, base)
          if (onPop === pop) onPop = null
          window.removeEventListener('beforeunload', unload)
          managers.delete(navigator)
        }
      }
    },
  }
  managers.set(navigator, manager)
  return manager
}
