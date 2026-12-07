import { Outlet } from 'react-router-dom'
import { Footer } from './Footer'
import { Header } from './Header'

export function SiteLayout() {
  return (
    <div className="min-h-screen bg-ivory text-espresso">
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
