import assert from 'node:assert/strict';
import {test} from 'node:test';
import {renderCodeBlock, codeLanguage} from '../portfolio/src/code-block';
import {highlightSource} from '../portfolio/src/code-highlighter';
import {stripCppLineComments} from '../shared/code-comments';

test('language aliases and filenames cover C++ headers, Python and Kotlin', () => {
  for (const filename of ['RaceTrack.cpp', 'RaceTrack.h', 'test.hpp']) assert.equal(codeLanguage(undefined, filename), 'cpp');
  assert.equal(codeLanguage(undefined, 'main.py'), 'python');
  assert.equal(codeLanguage(undefined, 'Main.kt'), 'kotlin');
  assert.equal(codeLanguage('C++'), 'cpp');
  assert.equal(codeLanguage('h'), 'cpp');
  assert.equal(codeLanguage('unknown'), 'text');
  assert.equal(codeLanguage('text', 'main.py'), 'text');
});
test('code content and filenames are escaped, never executed as markup', () => {
  const html = renderCodeBlock({code: '<script>alert("test")</script>', filename: '<img src=x>.cpp', language: 'cpp'});
  assert.doesNotMatch(html, /<script>|<img src=x>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /data-code-copy/);
  assert.match(html, /data-code-fullscreen/);
  assert.match(html, /\/icons\/fullscreen\.svg/);
  assert.match(html, /\/icons\/clipboard\.svg/);
  assert.doesNotMatch(html, /data-code-expand/);
  assert.doesNotMatch(html, /data-code-wrap/);
  assert.match(html, /data-language="cpp"/);
});
test('line comments are removed without damaging URLs, strings or raw literals', () => {
  const source = '// Heading\nconst char* url = "https://example.com"; // trailing\nconst auto raw = R"tag(// literal)tag";\n/* keep // inside block */\n';
  const result = stripCppLineComments(source);
  assert.doesNotMatch(result, /Heading|trailing/);
  assert.match(result, /https:\/\/example.com/);
  assert.match(result, /R"tag\(\/\/ literal\)tag"/);
  assert.match(result, /\/\* keep \/\/ inside block \*\//);
});
test('C++, Python and Kotlin use real syntax grammars with both VS Code themes', async () => {
  for (const [language, source] of [
    ['cpp', '#include "RaceTrack.h"\nint main() { return 0; }'],
    ['python', 'def greet(name):\n    return "Hello " + name'],
    ['kotlin', 'fun main() {\n    println("Hello")\n}'],
  ] as const) {
    const html = await highlightSource(source, language);
    assert.match(html, /shiki/);
    assert.match(html, /--shiki-light:/);
    assert.match(html, /<span style="color:/);
  }
});
