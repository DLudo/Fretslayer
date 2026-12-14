/**
 * Instantané d'un SVG (le manche) en image, pour que l'orbe le déforme : la
 * déformation tourbillonnante lit ce qui est sous elle dans cette image, une
 * fois pour toutes, au lieu de relire l'écran à chaque image.
 *
 * Les couleurs du SVG viennent de classes (jetons du thème) : elles sont
 * recopiées telles que calculées sur chaque élément du clone, qui se dessine
 * ensuite hors de la page, sans feuille de style. Une image chargée du
 * dehors (le manche peint) ne se dessine pas dans un SVG ainsi isolé : elle se
 * passe dans `beneath`, et se peint d'abord, à sa place, sous le SVG.
 */

const PAINT = [
  'fill',
  'stroke',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  // Dégradés du bois : leurs arrêts prennent aussi leur couleur des jetons.
  'stop-color',
  'stop-opacity',
] as const

/** Image du SVG à `scale` pixels par pixel CSS, ou `null` si le navigateur refuse. */
export async function snapshotSvg(
  svg: SVGSVGElement,
  scale: number,
  beneath: readonly HTMLImageElement[] = [],
): Promise<HTMLCanvasElement | null> {
  const box = svg.getBoundingClientRect()
  const { width, height } = box
  if (width === 0 || height === 0) return null
  const clone = svg.cloneNode(true) as SVGSVGElement
  const live = [svg, ...svg.querySelectorAll('*')]
  const copy = [clone, ...clone.querySelectorAll('*')]
  live.forEach((element, i) => {
    const computed = getComputedStyle(element)
    const target = copy[i] as SVGElement
    for (const property of PAINT) {
      target.style.setProperty(property, computed.getPropertyValue(property))
    }
  })
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('width', String(width))
  clone.setAttribute('height', String(height))
  clone.removeAttribute('class')

  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }),
  )
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(width * scale)
    canvas.height = Math.ceil(height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const sx = canvas.width / width
    const sy = canvas.height / height
    for (const layer of beneath) {
      // Pas encore chargée : on l'attend ; illisible, l'instantané s'en passe.
      const ready = await layer.decode().then(
        () => true,
        () => false,
      )
      if (!ready) continue
      const at = layer.getBoundingClientRect()
      ctx.drawImage(
        layer,
        (at.left - box.left) * sx,
        (at.top - box.top) * sy,
        at.width * sx,
        at.height * sy,
      )
    }
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Ce que l'orbe déforme : une image du fond et son échelle (pixels par pixel CSS du parent). */
export interface OrbBackdrop {
  image: CanvasImageSource
  scale: number
}
