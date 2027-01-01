import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const headers = JSON.parse(readFileSync('firebase.json', 'utf8')).hosting.headers[0].headers;
const csp = headers.find((h) => h.key === 'Content-Security-Policy')?.value || '';

// The policy is enforced, so a changed script in index.html stops running until its hash is changed too.
it('allows the script in index.html, and no other inline script', () => {
  const scripts = [...readFileSync('index.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((m) => `'sha256-${createHash('sha256').update(m[1].replace(/\r\n/g, '\n')).digest('base64')}'`);
  const rule = csp.split(';').find((r) => r.trim().startsWith('script-src'));
  expect(rule.match(/'sha256-[^']+'/g)).toEqual(scripts);
  expect(rule).not.toMatch(/unsafe-inline|'unsafe-eval'|\*/);
});

it('lets no other site show EVIE in a frame', () => {
  expect(csp).toContain("frame-ancestors 'none'");
});
