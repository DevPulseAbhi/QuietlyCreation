type SectionHeadingProps = {
  id?: string
  eyebrow: string
  title: string
  description?: string
  align?: 'left' | 'center'
}

export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  align = 'left',
}: SectionHeadingProps) {
  return (
    <header className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-muted-rose">{eyebrow}</p>
      <h2 id={id} className="font-heading text-4xl leading-[1.05] text-espresso sm:text-5xl">{title}</h2>
      {description ? (
        <p className="mt-5 text-base leading-8 text-espresso/75">{description}</p>
      ) : null}
    </header>
  )
}
