process.env.FIREBASE_PROJECT_ID = 'demo-quietly-creation'
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'

const { spawnSync } = require('node:child_process')
const result = spawnSync(
  process.execPath,
  ['node_modules/vitest/vitest.mjs', 'run', '--testTimeout=30000', 'api/_lib/bookingApi.integration.test.ts'],
  { stdio: 'inherit', env: process.env },
)

process.exit(result.status ?? 1)
