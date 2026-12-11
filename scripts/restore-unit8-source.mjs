import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, basename} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createClient} from '@sanity/client';
import {loadEnv} from 'vite';
import {stripCppLineComments} from '../shared/code-comments.ts';

const [cppPath, headerPath, adminDirectory, mode] = process.argv.slice(2);
if (!cppPath || !headerPath || !adminDirectory) throw new Error('Provide the C++ file, header file and local admin configuration directory.');
const env = loadEnv('development', resolve(adminDirectory), '');
if (!env.SANITY_API_TOKEN) throw new Error('Local admin Sanity configuration is unavailable.');
const client = createClient({projectId: env.SANITY_PROJECT_ID || env.VITE_SANITY_PROJECT_ID || 'bxr88bn5',
  dataset: env.SANITY_DATASET || 'production', apiVersion: '2025-01-01', token: env.SANITY_API_TOKEN,
  useCdn: false, perspective: 'raw'});
const published = await client.fetch(`*[_type == "unit" && slug.current == "unit-8-final-major-project" &&
  chapter->slug.current == "bpc-level-3-year-1" && !(_id in path("drafts.**"))][0]{_id,_rev,title,body}`);
if (!published) throw new Error('Unit 8 was not found.');
const draft = await client.fetch('*[_id == $id][0]{_id,_rev,title,body}', {id: `drafts.${published._id}`});
const documents = [published, ...(draft ? [draft] : [])];
const files = await Promise.all([cppPath, headerPath].map(async filename => ({
  _type: 'codeBlock', _key: randomUUID(), filename: basename(filename), language: 'cpp',
  code: stripCppLineComments(await readFile(resolve(filename), 'utf8')),
})));
const changes = documents.map(document => {
  const replacements = files.map((file, index) => {
    const oldFilename = index === 0 ? 'RaceTrack.cpp' : 'RaceTrack.h';
    const matches = document.body.map((block, position) => ({block, position})).filter(({block}) =>
      block._type === 'codeBlock' && (block.filename === file.filename || block.filename === oldFilename));
    if (matches.length > 1) throw new Error('Duplicate source blocks found. No changes made.');
    return {file, existing: matches[0]};
  });
  const anchor = document.body.findIndex(block => block._type === 'block' &&
    (block.children ?? []).map(child => child.text ?? '').join('').includes('access the Plugin'));
  if (anchor < 0) throw new Error('Could not identify the original plugin/source section. No changes made.');
  return {document, anchor, replacements};
});
console.log(JSON.stringify({unit: published.title, documents: changes.map(({document, anchor, replacements}) =>
  ({id: document._id, insertAfter: anchor,
    section: document.body.slice(0, anchor).findLast(block => block.style === 'h2')?.children?.map(child => child.text).join(''),
    existing: document.body.filter(block => block._type === 'codeBlock').map(block => block.filename),
    files: replacements.map(({file, existing}) => ({replace: existing?.block.filename ?? null, filename: file.filename, characters: file.code.length,
      matchesSource: existing?.block.filename === file.filename && existing?.block.code === file.code}))}))}));
if (mode !== '--apply') process.exit(0);
await mkdir('.vercel', {recursive: true});
await writeFile(`.vercel/unit8-code-backup-${Date.now()}.json`, JSON.stringify(documents, null, 2));
let transaction = client.transaction();
for (const {document, anchor, replacements} of changes) {
  transaction = transaction.patch(document._id, patch => {
    let next = patch.ifRevisionId(document._rev);
    const missing = [];
    for (const {file, existing} of replacements) {
      if (existing) {
        next = next.set({[`body[${existing.position}]`]: {...existing.block, ...file, _key: existing.block._key}});
      } else missing.push(file);
    }
    return missing.length ? next.insert('after', `body[${anchor}]`, missing) : next;
  });
}
await transaction.commit();
console.log('Updated source code blocks. Surrounding content preserved.');
