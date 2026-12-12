import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'

const routes = {
  create: 'api/_lib/createHandler.ts',
  status: 'api/_lib/statusHandler.ts',
  payment: 'api/_lib/paymentHandler.ts',
  reviewSubmit: 'api/_lib/reviewSubmitHandler.ts',
  reviewList: 'api/_lib/reviewListHandler.ts',
}

await build({
  entryPoints: routes,
  outdir: 'api/_bundled',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  sourcemap: false,
})

await mkdir('api/_bundled', { recursive: true })
for (const name of Object.keys(routes)) {
  await writeFile(
    `api/_bundled/${name}.d.ts`,
    "import type { ApiRequest, ApiResponse } from '../_lib/http.js'\ndeclare const handler: (request: ApiRequest, response: ApiResponse) => Promise<void>\nexport default handler\n",
  )
}
