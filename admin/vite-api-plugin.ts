import {readFile, stat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {IncomingMessage, ServerResponse} from 'node:http'
import type {Plugin} from 'vite'
import {matchRoute} from './api/_lib/router'
import {parseCookies, wrap, type ApiRequest, type ApiResponse} from './api/_lib/http'
import {runOrderWorker} from './api/_lib/orders'
import {parseUpbgeBlendNodes} from '../shared/upbge-blend-parser'

function wrapResponse(res: ServerResponse): ApiResponse {
  const apiRes = res as ApiResponse
  apiRes.status = (code: number) => {
    res.statusCode = code
    return apiRes
  }
  apiRes.json = (payload: unknown) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(payload))
  }
  return apiRes
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  return JSON.parse(raw)
}

export function adminApiPlugin(): Plugin {
  return {
    name: 'admin-api',
    configureServer(server) {
      process.env.LOCAL_ORDER_ADMIN = 'true'
      let stopped = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const tick = async () => {
        try { await runOrderWorker() }
        catch { /* Orders page reports connection errors without logging private customer data. */ }
        if (!stopped) timer = setTimeout(() => { void tick() }, 60000)
      }
      timer = setTimeout(() => { void tick() }, 1500)
      server.httpServer?.once('close', () => { stopped = true; clearTimeout(timer) })
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) {
          next()
          return
        }

        // Local-only bridge: reads UPBGE's native node copybuffer (`%TEMP%/copybuffer_nodes.blend`)
        // written by UPBGE's `source/blender/editors/space_node/clipboard.cc` on Ctrl+C.
        const urlPath = req.url.split('?')[0]
        if (urlPath === '/api/upbge-clipboard' && (req.method ?? 'GET') === 'GET') {
          const copybufferPath = join(tmpdir(), 'copybuffer_nodes.blend')
          try {
            const [buf, info] = await Promise.all([readFile(copybufferPath), stat(copybufferPath)])
            const tree = parseUpbgeBlendNodes(buf)
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            res.end(JSON.stringify({ok: true, tree, mtimeMs: info.mtimeMs, source: copybufferPath}))
          } catch (error) {
            const code = (error as NodeJS.ErrnoException)?.code
            res.statusCode = code === 'ENOENT' ? 404 : 422
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(
              JSON.stringify({
                ok: false,
                error:
                  code === 'ENOENT'
                    ? 'No copied UPBGE nodes found yet — select your nodes in UPBGE and press Ctrl+C first.'
                    : error instanceof Error
                      ? error.message
                      : 'Could not read UPBGE copybuffer_nodes.blend',
              }),
            )
          }
          return
        }

        const method = req.method ?? 'GET'
        const matched = matchRoute(method, req.url)
        if (!matched) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({error: 'Not found'}))
          return
        }

        try {
          const apiReq = req as ApiRequest
          apiReq.cookies = parseCookies(req.headers.cookie)
          apiReq.query = matched.query
          if (method !== 'GET' && method !== 'HEAD') {
            apiReq.body = await readBody(req)
          }
          await wrap(matched.handler)(apiReq, wrapResponse(res))
        } catch (error) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({error: error instanceof Error ? error.message : 'Server error'}))
        }
      })
    },
  }
}
