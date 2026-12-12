import {createClient} from '@sanity/client';
export type FeedSnapshot = {body: string; savedAt: number};
export type FeedStore = {load(kind: string): Promise<FeedSnapshot | undefined>; save(kind: string, snapshot: FeedSnapshot): Promise<void>};

export function sanityFeedStore(): FeedStore {
  const client = () => createClient({projectId: process.env.SANITY_PROJECT_ID || 'bxr88bn5', dataset: process.env.SANITY_DATASET || 'production',
    apiVersion: '2025-01-01', useCdn: false, token: process.env.SANITY_API_TOKEN});
  return {
    async load(kind) {
      const snapshot = await client().fetch<FeedSnapshot | null>('*[_id == $id][0]{body,savedAt}', {id: `publicFeedSnapshot.${kind}`}, {signal: AbortSignal.timeout(1500)});
      return snapshot && typeof snapshot.body === 'string' && Number.isFinite(snapshot.savedAt) ? snapshot : undefined;
    },
    async save(kind, snapshot) {
      if (!process.env.SANITY_API_TOKEN) return;
      await client().createOrReplace({_id: `publicFeedSnapshot.${kind}`, _type: 'publicFeedSnapshot', ...snapshot}, {signal: AbortSignal.timeout(1500)});
    },
  };
}
