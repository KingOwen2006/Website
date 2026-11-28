# King Owen Local Admin

This editor runs on this computer. It manages Education content in the existing Sanity project, and published post links open on beta.kingowen.fyi.

Beta and main read the same Sanity production dataset. Saving an existing public, published unit updates that shared copy. Use Publish for a new draft. Open either site from the post settings to check the result. Main uses Sanity's CDN, so its updates can take longer to appear.

## Run locally

From this checkout, run `npm run admin` and open http://127.0.0.1:3333/.

Set `ADMIN_PASSWORD`, `SESSION_SECRET`, and `SANITY_API_TOKEN` in the ignored `admin/.env.local` file. The token must have write access to the existing Sanity dataset to load and save posts. Keep those values out of Git.

## Schema and types

Schema lives in [`../sanity`](../sanity). Deploy with `npm run schema:deploy`. Regenerate types with `npm run typegen`.

## Adding custom blocks

Register a block from any admin module:

```ts
import {registerBlock} from './editor/extensions'

registerBlock({
  type: 'callout',
  label: 'Callout',
  description: 'Highlighted note',
  aliases: ['callout', 'note'],
  category: 'text',
  icon: '!',
  kind: 'block',
})
```

Then add the matching Sanity object type, Portable Text editor schema entry, `ObjectBlock` editor UI, and a renderer in `src/components/experience/PortableTextRenderer.tsx`.

## Adding SEO checks or sidebar panels

```ts
import {registerSeoCheck, registerSidebarPanel} from './editor/extensions'

registerSeoCheck((post) => ({
  id: 'custom',
  label: 'Custom check',
  status: post.title ? 'good' : 'bad',
  detail: 'Example extension',
}))

registerSidebarPanel({
  id: 'notes',
  label: 'Notes',
  render: ({post}) => <p>{post.title}</p>,
})
```
