import { adminRoute } from './admin'
import { authRoute, getUser } from './auth'
import type { Env } from './env'
import { errorResponse, isSameOrigin, json } from './http'
import { HttpError } from './lib'
import { track } from './analytics'
import { demoRoute } from './demo'
import { serveMedia } from './media'
import { productsRoute } from './products'
import { publicRoute } from './public'
import { pushRoute, scheduled } from './push'
import { allowed } from './roles'
import { suppliesRoute } from './supplies'
import { teamRoute } from './team'
import { waitlistRoute } from './waitlist'

/**
 * API Worker. Only /api/* reaches this code (see `run_worker_first` in wrangler.jsonc);
 * the React app is served as free static assets.
 */
export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url)
    try {
      if (pathname === '/api/health') {
        const db = await env.DB.prepare('SELECT COUNT(*) AS services FROM services').first<{ services: number }>()
        return json({ ok: true, time: new Date().toISOString(), services: db?.services ?? 0 })
      }
      if (pathname.startsWith('/media/')) return await serveMedia(request, env, ctx)
      // Analytics beacon: no Origin check (sendBeacon may omit it); the payload is strictly validated instead.
      if (pathname === '/api/public/track' && request.method === 'POST') return await track(request, env)
      if (pathname.startsWith('/api/public/')) return await publicRoute(request, env, pathname.slice('/api/public/'.length), ctx)
      if (pathname.startsWith('/api/auth/')) {
        if (request.method !== 'GET' && !isSameOrigin(request)) return errorResponse(403, 'Origen no permitido')
        return await authRoute(request, env, pathname.slice('/api/auth/'.length))
      }
      if (pathname.startsWith('/api/admin/')) {
        // Every admin call needs a session; writes must also come from this same site.
        if (request.method !== 'GET' && !isSameOrigin(request)) return errorResponse(403, 'Origen no permitido')
        const user = await getUser(request, env)
        if (!user) return errorResponse(401, 'Sesión cerrada')
        const path = pathname.slice('/api/admin/'.length)
        // Role check on the server: what each person may do (see roles.ts).
        if (!allowed(user.role, request.method, path)) return errorResponse(403, 'Tu usuario no tiene permiso para esto. Pídeselo a la administración.')
        if (path.startsWith('push/')) return await pushRoute(request, env, path.slice('push/'.length), user)
        if (path === 'waitlist' || path.startsWith('waitlist/')) return await waitlistRoute(request, env, path.slice('waitlist'.length).replace(/^\//, ''))
        if (path === 'supplies' || path.startsWith('supplies/')) return await suppliesRoute(request, env, path.slice('supplies'.length).replace(/^\//, ''), user)
        if (path.startsWith('demo/')) return await demoRoute(request, env, path.slice('demo/'.length), user, ctx)
        const team = await teamRoute(request, env, path, user)
        if (team) return team
        const products = await productsRoute(request, env, path, user)
        if (products) return products
        return await adminRoute(request, env, user, path)
      }
      return errorResponse(404, 'Ruta no encontrada')
    } catch (error) {
      if (error instanceof HttpError) return errorResponse(error.status, error.message)
      console.error('Unhandled API error', error)
      return errorResponse(500, 'Algo salió mal. Inténtalo de nuevo.')
    }
  },
  /** Cron triggers (see wrangler.jsonc): daily summaries and reminders by push notification. */
  async scheduled(event, env, ctx) {
    ctx.waitUntil(scheduled(env, event.cron, new Date(event.scheduledTime)))
  },
} satisfies ExportedHandler<Env>
