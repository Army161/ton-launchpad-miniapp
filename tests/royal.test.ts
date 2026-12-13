import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { Artwork, type Scene } from '../src/components/Artwork';

describe('royal artwork', () => {
  it('ships an image for each main navigation destination', () => {
    const files = readdirSync('public/royal');
    for (const scene of ['sapphire', 'panther', 'rocket', 'vault', 'wolf'] as const) {
      const html = renderToStaticMarkup(createElement(Artwork, {scene}));
      expect(files).toContain(html.match(/src="\/royal\/([^"]+)"/)?.[1]);
      expect(html).toContain('alt=""');
    }
  });
  it('defers nonessential artwork on sheets', () => {
    const scene: Scene = 'helmet';
    const html = renderToStaticMarkup(createElement(Artwork, {scene, inset:true}));
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain('rel="preload"');
  });
});

it('uses the same public domain for TON Connect and all wallet links', async () => {
  const { CONFIG } = await import('../src/lib/config');
  const manifest = JSON.parse(readFileSync('public/tonconnect-manifest.json', 'utf8'));
  expect(CONFIG.manifestUrl).toBe('https://tonlaunchpad.app/tonconnect-manifest.json');
  for (const key of ['url', 'iconUrl', 'termsOfUseUrl', 'privacyPolicyUrl']) {
    expect(new URL(manifest[key]).origin).toBe('https://tonlaunchpad.app');
  }
});
