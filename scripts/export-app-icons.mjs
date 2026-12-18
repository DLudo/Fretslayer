/**
 * Génère les icônes de la webapp (écran d'accueil de l'iPhone, de l'iPad et
 * d'Android) à partir du logo : `node scripts/export-app-icons.mjs`.
 *
 * Le logo (`src/assets/neckslayer-logo.webp`, lettres argent sur halo rouge,
 * fond transparent) est posé au centre d'un carré de la couleur du fond du jeu.
 * Il tient dans le cercle central qu'Android garde d'une icône « maskable »
 * (80 % du côté), si bien qu'une même image sert partout ; iOS arrondit
 * lui-même les coins. À relancer quand le logo change.
 *
 * Le rendu passe par Chromium : il faut Playwright, installé à part (il l'est
 * déjà dans les sessions cloud), pas une dépendance du jeu.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// `require` plutôt qu'`import` : il trouve aussi un Playwright installé globalement (NODE_PATH).
const { chromium } = createRequire(import.meta.url)('playwright')

/** Couleur du fond du jeu (`--background` du thème sombre), reprise par le manifeste. */
const BACKGROUND = '#0a0a0a'
/** Largeur du logo, en part du côté : son lettrage reste dans le cercle sûr des icônes « maskable ». */
const LOGO_WIDTH = 0.94
/** Fichier de `public/` → côté en pixels. */
const ICONS = {
  'apple-touch-icon.png': 180,
  'icon-192.png': 192,
  'icon-512.png': 512,
}

const logo = readFileSync(resolve(root, 'src/assets/neckslayer-logo.webp')).toString('base64')
const page = (size) => `<!doctype html>
<html><body style="margin:0">
  <div style="width:${size}px;height:${size}px;display:grid;place-items:center;background:${BACKGROUND}">
    <img src="data:image/webp;base64,${logo}" style="width:${LOGO_WIDTH * 100}%;height:auto" />
  </div>
</body></html>`

const browser = await chromium.launch()
try {
  for (const [file, size] of Object.entries(ICONS)) {
    const tab = await browser.newPage({ viewport: { width: size, height: size } })
    await tab.setContent(page(size))
    await tab.locator('img').evaluate((img) => img.decode())
    writeFileSync(resolve(root, 'public', file), await tab.screenshot({ type: 'png' }))
    await tab.close()
    console.log(`public/${file} (${size} × ${size})`)
  }
} finally {
  await browser.close()
}
