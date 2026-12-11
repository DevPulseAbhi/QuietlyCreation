import { Container } from '../../components/common/Container'
import { SectionHeading } from '../../components/common/SectionHeading'

type ContentPageProps = {
  title: string
  eyebrow: string
}

export function ContentPage({ title, eyebrow }: ContentPageProps) {
  return (
    <section className="min-h-[520px] bg-ivory pb-24 pt-24 sm:pt-40">
      <Container>
        <SectionHeading
          eyebrow={eyebrow}
          title={title}
          description="This area is reserved as part of the staged application foundation. Live business content will be connected in the next implementation phase."
        />
      </Container>
    </section>
  )
}
