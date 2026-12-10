import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { localBookingApi } from './vite.api'

export default defineConfig({
  plugins: [react(), {
    name: 'local-booking-api',
    configureServer(server) {
      server.middlewares.use(localBookingApi(server))
    },
  }],
})
