import { describe, expect, it } from 'vitest';

import {
  extractTabDomain,
  formatCompactCount,
  isRenderableFaviconUrl,
  splitPresetLabel,
} from './presetFormatting';

describe('presetFormatting', () => {
  it('splits single parenthetical preset labels across languages', () => {
    expect(splitPresetLabel('Tonight (at 18:00)')).toEqual({
      title: 'Tonight',
      meta: 'at 18:00',
    });

    expect(splitPresetLabel('Este Fim de Semana (Sábado, 09:00)')).toEqual({
      title: 'Este Fim de Semana',
      meta: 'Sábado, 09:00',
    });
  });

  it('joins multiple parenthetical groups cleanly with a middle dot', () => {
    expect(splitPresetLabel('Later today (+3h) (22:30)')).toEqual({
      title: 'Later today',
      meta: '+3h · 22:30',
    });
  });

  it('handles labels without parentheses gracefully', () => {
    expect(splitPresetLabel('Custom date & time')).toEqual({
      title: 'Custom date & time',
      meta: null,
    });
  });

  it('extracts clean domain names from tab URLs', () => {
    expect(extractTabDomain('https://www.awwwards.com/websites/')).toBe(
      'awwwards.com'
    );
    expect(extractTabDomain('chrome://extensions')).toBe('chrome://extensions');
    expect(extractTabDomain('not a url')).toBeNull();
  });

  it('allows only web and data-image favicons in extension views', () => {
    expect(isRenderableFaviconUrl('https://example.com/favicon.ico')).toBe(true);
    expect(isRenderableFaviconUrl('http://127.0.0.1:4173/favicon.svg')).toBe(true);
    expect(isRenderableFaviconUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isRenderableFaviconUrl('file:///C:/Users/demo/icon.png')).toBe(false);
    expect(isRenderableFaviconUrl('chrome://theme/IDR_ICON')).toBe(false);
    expect(isRenderableFaviconUrl(undefined)).toBe(false);
  });

  it('caps compact tab counters with + beyond the max threshold', () => {
    expect(formatCompactCount(0)).toBe('0');
    expect(formatCompactCount(1)).toBe('1');
    expect(formatCompactCount(999)).toBe('999');
    expect(formatCompactCount(1000)).toBe('999+');
    expect(formatCompactCount(4280)).toBe('999+');
    expect(formatCompactCount(99, 99)).toBe('99');
    expect(formatCompactCount(100, 99)).toBe('99+');
  });
});
