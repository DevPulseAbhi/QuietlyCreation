import { ArrowRight, Clock3, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../common/Button'
import type { ServiceCatalogItem } from '../../features/services/types'
import { formatServicePrice } from '../../features/services/formatServicePrice'

type ServiceCardProps = {
  service: ServiceCatalogItem & { coverImageURL?: string | null }
  selected?: boolean
  onSelect?: (serviceId: string) => void
}

function formatDuration(durationMinutes: number | null) {
  return durationMinutes === null ? 'To be confirmed' : `${durationMinutes} min`
}

export function ServiceCard({ service, selected = false, onSelect }: ServiceCardProps) {
  return (
    <article
      className={`flex h-full flex-col rounded-[1.75rem] border bg-soft-white p-6 transition duration-300 sm:p-7 ${
        selected
          ? 'border-muted-rose ring-2 ring-muted-rose/20 shadow-soft'
          : 'border-espresso/10 hover:-translate-y-1 hover:border-muted-rose/35 hover:shadow-soft'
      }`}
    >
      {service.coverImageURL ? (
        <img
          src={service.coverImageURL}
          alt={`Representative image for ${service.name}`}
          loading="lazy"
          decoding="async"
          className="mb-5 aspect-[4/3] w-full rounded-2xl object-cover"
        />
      ) : null}
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex rounded-full bg-ivory px-3 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-muted-rose">
            {service.isPlaceholder ? 'Placeholder only' : 'Service'}
          </span>
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-espresso/50">
            {service.categoryName}
          </p>
        </div>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-beige/50 text-muted-rose">
          <Sparkles size={18} aria-hidden="true" />
        </span>
      </div>

      <h3 className="mt-5 font-heading text-3xl leading-tight text-espresso">{service.name}</h3>
      <p className="mt-3 flex-1 text-sm leading-7 text-espresso/65">{service.description}</p>

      <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-espresso/10 pt-5">
        <div>
          <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-espresso/50">
            <Clock3 size={13} aria-hidden="true" /> Duration
          </dt>
          <dd className="mt-2 text-sm font-medium text-espresso">{formatDuration(service.durationMinutes)}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-espresso/50">Price</dt>
          <dd className="mt-2 text-sm font-medium text-espresso">
            {formatServicePrice(service.price) ?? 'To be confirmed'}
          </dd>
        </div>
      </dl>

      {onSelect ? (
        <button
          type="button"
          onClick={() => onSelect(service.id)}
          aria-pressed={selected}
          className={`mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold tracking-[0.04em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose focus-visible:ring-offset-2 ${
            selected
              ? 'border-espresso bg-espresso text-soft-white'
              : 'border-espresso/25 bg-soft-white text-espresso hover:border-muted-rose hover:bg-ivory'
          }`}
        >
          {selected
            ? service.isPlaceholder ? 'Selected for preview' : 'Selected'
            : service.isPlaceholder ? 'Choose this preview' : 'Select service'}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      ) : (
        <Button
          as={Link}
          to={`/booking?serviceId=${encodeURIComponent(service.id)}`}
          variant="secondary"
          className="mt-6 w-full gap-2"
        >
          {service.isPlaceholder ? 'Choose for preview' : 'Choose service'}
          <ArrowRight size={15} aria-hidden="true" />
        </Button>
      )}
    </article>
  )
}
