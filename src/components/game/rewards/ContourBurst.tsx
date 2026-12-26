import { useEffect, useRef, type RefObject } from 'react'

/** Durée du ruissellement d'étincelles après l'explosion (ms). */
const TRICKLE_MS = 1800

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
}

/**
 * Gerbe de particules qui part de tout le contour de la carte, puis quelques
 * étincelles pendant `TRICKLE_MS` ; la boucle s'arrête quand tout est retombé.
 * Canvas posé sur toute la fenêtre, sans capter les clics.
 */
export function ContourBurst({ target }: { target: RefObject<HTMLDivElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const style = getComputedStyle(document.documentElement)
    const violet = style.getPropertyValue('--boss-violet').trim() || '#a855f7'
    const palette = [violet, violet, '#ffd166', '#ffffff', '#ff7ab6']
    // Résolution simple : des points flous à 1× ne se voient pas, et coûtent quatre fois moins.
    const dpr = 1
    const resize = () => {
      el.width = window.innerWidth * dpr
      el.height = window.innerHeight * dpr
    }
    resize()
    window.addEventListener('resize', resize)

    const particles: Particle[] = []
    const rect = () => target.current?.getBoundingClientRect() ?? null
    // Un point du contour (périmètre parcouru de 0 à 1), avec sa normale sortante.
    const onContour = (r: DOMRect, t: number) => {
      const w = r.width
      const h = r.height
      const d = t * 2 * (w + h)
      if (d < w) return { x: r.left + d, y: r.top, nx: 0, ny: -1 }
      if (d < w + h) return { x: r.right, y: r.top + d - w, nx: 1, ny: 0 }
      if (d < 2 * w + h) return { x: r.right - (d - w - h), y: r.bottom, nx: 0, ny: 1 }
      return { x: r.left, y: r.bottom - (d - 2 * w - h), nx: -1, ny: 0 }
    }
    const spawn = (count: number, speed: [number, number], life: [number, number]) => {
      const r = rect()
      if (!r) return
      for (let i = 0; i < count; i++) {
        const p = onContour(r, Math.random())
        const v = speed[0] + Math.random() * (speed[1] - speed[0])
        const spread = (Math.random() - 0.5) * 0.9
        particles.push({
          x: p.x,
          y: p.y,
          vx: (p.nx + spread * Math.abs(p.ny)) * v,
          vy: (p.ny + spread * Math.abs(p.nx)) * v,
          life: 0,
          max: life[0] + Math.random() * (life[1] - life[0]),
          size: 1.5 + Math.random() * 3.5,
          color: palette[Math.floor(Math.random() * palette.length)],
        })
      }
    }
    // L'explosion part quand la carte a jailli (presque à sa taille), puis une
    // seconde vague plus douce ; ensuite, des étincelles ruissellent.
    let burst = 0
    let burstAt = 0

    let frame = 0
    let last = performance.now()
    let trickle = 0
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const r = rect()
      if (burst === 0 && r && r.width > 200) {
        spawn(140, [280, 800], [0.7, 1.4])
        burst = 1
        burstAt = now
      } else if (burst === 1 && now - burstAt > 180) {
        spawn(50, [140, 400], [0.7, 1.3])
        burst = 2
      }
      // Quelques étincelles le long du contour, pendant TRICKLE_MS seulement.
      if (burst > 0 && now - burstAt < TRICKLE_MS) trickle += dt
      while (trickle > 0.08) {
        trickle -= 0.08
        spawn(1, [30, 110], [0.5, 1.1])
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, el.width, el.height)
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.life += dt
        if (p.life >= p.max) {
          particles.splice(i, 1)
          continue
        }
        p.vx *= 1 - 1.6 * dt
        p.vy = p.vy * (1 - 1.6 * dt) + 260 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        const fade = 1 - p.life / p.max
        ctx.globalAlpha = fade
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * fade), 0, Math.PI * 2)
        ctx.fill()
      }
      // Tout est retombé : plus rien à dessiner, la boucle s'arrête.
      if (burst > 0 && particles.length === 0 && now - burstAt > TRICKLE_MS) return
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [target])
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="pointer-events-none fixed inset-0 size-full"
      style={{ width: '100vw', height: '100vh' }}
    />
  )
}
