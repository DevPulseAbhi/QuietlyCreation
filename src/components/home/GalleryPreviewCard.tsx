import { Reveal } from '../common/Reveal'

type GalleryPreviewCardProps = {
  src: string
  alt: string
  index: number
  className?: string
  delay?: number
}

export function GalleryPreviewCard({
  src,
  alt,
  index,
  className = '',
  delay = 0,
}: GalleryPreviewCardProps) {
  return (
    <Reveal delay={delay} className={className}>
      <figure className="group relative overflow-hidden rounded-[1.75rem] bg-beige shadow-soft">
        <div className="aspect-[.78] overflow-hidden">
          <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.04]"
          />
        </div>
        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/85 via-espresso/55 to-transparent px-5 pb-5 pt-16 text-soft-white sm:px-6 sm:pb-6">
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-rose">
            Editorial reference · {String(index).padStart(2, '0')}
          </span>
          <p className="mt-2 text-xs text-soft-white/85">Sample photography · illustrative service imagery</p>
        </figcaption>
      </figure>
    </Reveal>
  )
}
