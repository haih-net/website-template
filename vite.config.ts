import { defineConfig, loadEnv, type Plugin } from 'vite'
import { reactRouter } from '@react-router/dev/vite'
import wyw from '@wyw-in-js/vite'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { lookup } from 'mrmime'

function serveShared(): Plugin {
  const sharedDir = resolve(import.meta.dirname, 'shared')
  return {
    name: 'serve-shared',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || req.method !== 'GET') {
          return next()
        }
        const pathname = new URL(req.url, 'http://localhost').pathname
        const filePath = join(sharedDir, pathname)
        if (
          filePath.startsWith(sharedDir) &&
          existsSync(filePath) &&
          statSync(filePath).isFile()
        ) {
          const mime = lookup(filePath) || 'application/octet-stream'
          res.setHeader('Content-Type', mime)
          res.end(readFileSync(filePath))
          return
        }
        next()
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    build: { assetsDir: env.BUILD_ASSETS_DIR || 'assets' },
    resolve: {
      alias: {
        app: resolve(import.meta.dirname, 'app'),
        server: resolve(import.meta.dirname, 'server'),
      },
    },
    plugins: [
      wyw({ include: ['**/*.{ts,tsx}'] }),
      // React Router owns the application build pipeline, not the test runner.
      !process.env.VITEST && !process.env.STORYBOOK && reactRouter(),
      serveShared(),
    ],
    server: {
      watch: {
        ignored: [
          resolve(import.meta.dirname, 'server/database/data/**'),
          resolve(import.meta.dirname, 'build/**'),
          resolve(import.meta.dirname, 'shared/**'),
          resolve(import.meta.dirname, 'storage/**'),
          resolve(import.meta.dirname, 'uploads/**'),
          resolve(import.meta.dirname, 'docker/**'),
        ],
      },
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem}',
          '**/.git/**',
          '**/storage/**',
          '**/docker/codex/home/**',
          '**/docker/codex/bin/**',
          '**/docker/traefik/certs/**',
          '**/server/database/data/**',
        ],
      },
      allowedHosts: ['haih.localhost'],
      ws: { path: '/__vite_hmr' },
    },
    define: {
      'import.meta.env.NEXT_PUBLIC_SITE_SIGNUP_STRATEGY': JSON.stringify(
        env.NEXT_PUBLIC_SITE_SIGNUP_STRATEGY || '',
      ),
      'import.meta.env.NEXT_PUBLIC_SITE_SIGNIN_ENABLED': JSON.stringify(
        env.NEXT_PUBLIC_SITE_SIGNIN_ENABLED || '',
      ),
      'process.env.NEXT_PUBLIC_CRYPTO_ENABLED': JSON.stringify(
        env.NEXT_PUBLIC_CRYPTO_ENABLED || 'false',
      ),
      'process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME': JSON.stringify(
        env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || '',
      ),
      'process.env.PUBLIC_AUTH_PROVIDERS_METAMASK_ENABLED': JSON.stringify(
        env.PUBLIC_AUTH_PROVIDERS_METAMASK_ENABLED || '',
      ),
    },
  }
})
