import sharp from 'sharp';
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const directory = new URL('../public/assets/', import.meta.url);
for (const [name, width] of [['frame16', 1600], ['twidget-cover', 1024], ['image2', 960]]) {
  const source = fileURLToPath(new URL(`${name}.png`, directory));
  const target = fileURLToPath(new URL(`${name}.webp`, directory));
  await sharp(source).resize({width, withoutEnlargement: true}).webp({quality: 88, effort: 6}).toFile(target);
  const [before, after] = await Promise.all([stat(source), stat(target)]);
  console.log(`${name}: ${before.size} → ${after.size} bytes (${((1 - after.size / before.size) * 100).toFixed(1)}% smaller)`);
}
