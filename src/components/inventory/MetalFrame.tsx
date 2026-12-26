import type { ReactNode } from 'react'

import frameUrl from '@/assets/inventory/cadre-metal.webp'
import { cn } from '@/lib/utils'

/**
 * Vignette sertie du cadre métallique de la maquette (« metal-frame »),
 * toujours le même, autour de l'illustration d'un objet ou de l'emblème d'un
 * héros. Les cotes suivent la maquette : 93 px, l'illustration en retrait de
 * 10 px sous le chanfrein du cadre ; 72 px sur un écran étroit.
 */
export function MetalFrame({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}): ReactNode {
  return (
    <span
      aria-hidden
      data-slot="metal-frame"
      className={cn('relative block size-18 shrink-0 sm:size-[93px]', className)}
    >
      <span className="absolute inset-[10.75%] overflow-hidden">{children}</span>
      <img
        src={frameUrl}
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-0 size-full select-none"
      />
    </span>
  )
}
