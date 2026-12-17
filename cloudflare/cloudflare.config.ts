import { defineConfig, exports, bindings } from 'cf/config'
import * as entrypoint from './worker.mjs' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'the-last-panel',
    compatibilityDate: '2026-12-10',
    entrypoint,
    workersDev: true,
    previewUrls: false,
    observability: { enabled: false },
    assets: { runWorkerFirst: ['/', '/sky/*'] },
    env: { ASSETS: bindings.assets() },
    exports: { SkyRoom: exports.durableObject({ storage: 'sqlite' }) }
  }
})
