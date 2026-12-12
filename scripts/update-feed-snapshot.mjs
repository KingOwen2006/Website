import {mkdir, writeFile} from 'node:fs/promises';
const ids = ['2122295997917257807','2122021469496783241','2121585887238828410','2120909984158425567','2120227946774536650','2120140523360928119','2119386638531092985','2118399004023439396','2117278160001646923','2116537845749883276','2109599498968207449'];
const results = [];
let offset = 0;
await Promise.all(Array.from({length: 3}, async () => {
  while (offset < ids.length) {
    const id = ids[offset++];
    try {
      const response = await fetch(`https://api.fxtwitter.com/KingOwenFYI/status/${id}`, {signal: AbortSignal.timeout(10000)});
      const payload = await response.json();
      const post = payload.tweet;
      if (response.ok && post?.id === id && post.author?.screen_name?.toLowerCase() === 'kingowenfyi' && !post.replying_to && !post.reposted_by && !post.quote) results.push(post);
    } catch { /* Keep every confirmed public post even if another lookup fails. */ }
  }
}));
if (results.length < 3) throw new Error('Not enough verified public posts to update the fallback.');
results.sort((a,b) => (b.created_timestamp || 0) - (a.created_timestamp || 0));
await mkdir('portfolio/public', {recursive: true});
await writeFile('portfolio/public/feed-snapshot.json', JSON.stringify({savedAt: Date.now(), timeline: {results}, profile: {user: results[0].author}}));
console.log(`Saved ${results.length} verified original public posts for first-time visitor fallback.`);
