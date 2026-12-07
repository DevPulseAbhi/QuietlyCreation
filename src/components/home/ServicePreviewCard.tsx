import { Sparkles } from 'lucide-react'
import { Reveal } from '../common/Reveal'

type ServicePreviewCardProps = {
  index: number
  description: string
  delay?: number
}

export function ServicePreviewCard({
  index,
  description,
  delay = 0,
}: ServicePreviewCardProps) {
  return (
    <Reveal delay={delay}>
      <article className="group h-full rounded-[1.75rem] border border-espresso/10 bg-soft-white p-7 transition duration-300 hover:-translate-y-1 hover:border-muted-rose/35 hover:shadow-soft sm:p-8">
        <div className="flex items-center justify-between">
          <span className="font-heading text-3xl text-muted-rose/75">{String(index).padStart(2, '0')}</span>
          <span className="grid h-11 w-11 place-items-center rounded-full bg-ivory text-muted-rose transition group-hover:bg-beige/60">
            <Sparkles size={18} aria-hidden="true" />
          </span>
        </div>
        <p className="mt-8 text-[9px] font-bold uppercase tracking-[0.2em] text-muted-rose">
          Placeholder · menu to be confirmed
        </p>
        <h3 className="mt-3 font-heading text-3xl leading-tight text-espresso">
          Service details coming soon
        </h3>
        <p className="mt-4 text-sm leading-7 text-espresso/65">{description}</p>
      </article>
    </Reveal>
  )
}
