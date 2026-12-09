import type {Plugin, ViteDevServer} from 'vite'
import {handlePublicFeed} from '../server/public-feed'

export function feedApi(): Plugin {
  const install = (server: Pick<ViteDevServer, 'middlewares'>) => {
    server.middlewares.use((req, res, next) => {
      if ((req.url || '').split('?')[0] === '/api/feed') void handlePublicFeed(req, res).catch(next)
      else next()
    })
  }
  return {name: 'public-feed-api', configureServer: install, configurePreviewServer: install}
}
