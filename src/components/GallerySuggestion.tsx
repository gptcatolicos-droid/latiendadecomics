import type { GalleryLink } from '@/lib/gallery-match'

export default function GallerySuggestion({gallery}:{gallery?:GalleryLink}) {
  if (!gallery) return null
  return <a className="gallery-suggestion" href={'/blog/covers/'+gallery.slug}>
    ¿Quieres ver la galería de portadas de {gallery.title}? <span aria-hidden="true">→</span>
  </a>
}
