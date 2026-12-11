import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeProjectSources, selectProjects, safeProjectUrl, type Project } from '../portfolio/src/projects-data';

const project = (index: number): Project => ({id: String(index), slug: String(index), title: `Project ${index}`, category: 'Cars', summary: '', actions: [], publishedAt: new Date(2026, 0, index + 1).toISOString()});
test('the carousel shows the newest eight while the full page retains older projects', () => {
  const collection = {projects: Array.from({length: 10}, (_, index) => project(index)), education: []};
  const newest = selectProjects(collection, false, 8);
  assert.equal(newest.length, 8);
  assert.deepEqual(newest.map(item => item.id), ['9', '8', '7', '6', '5', '4', '3', '2']);
  collection.projects.push(project(10));
  assert.equal(selectProjects(collection, false, 8)[0].id, '10');
  assert.equal(selectProjects(collection, false, 8).some(item => item.id === '2'), false);
  assert.equal(selectProjects(collection, false).length, 11);
});
test('Education projects are included only when enabled', () => {
  const collection = {projects: [project(0)], education: [project(1)]};
  assert.equal(selectProjects(collection, false).length, 1);
  assert.equal(selectProjects(collection, true).length, 2);
});
test('adding CMS projects preserves the original archive and matching slugs replace entries', () => {
  const original = project(0);
  assert.equal(mergeProjectSources([original], [project(1)]).length, 2);
  const replacement = {...original, id: 'sanity-document', title: 'Updated title'};
  assert.deepEqual(mergeProjectSources([original], [replacement]), [replacement]);
});
test('project destinations reject scripts, protocol-relative URLs and insecure hosts', () => {
  for (const value of ['javascript:alert(1)', '//example.com', '/\\example.com', 'http://example.com']) assert.equal(safeProjectUrl(value), undefined);
  assert.equal(safeProjectUrl('/projects/?project=bmw-e30'), '/projects/?project=bmw-e30');
  assert.equal(safeProjectUrl('https://github.com/example/repo'), 'https://github.com/example/repo');
});
