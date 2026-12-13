import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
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
