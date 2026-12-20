// Unit & component tests for Color Accessibility: pigment naming, palette extraction,
// AccessibilityProvider document attributes/persistence, and AccessibilityModal controls.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AccessibilityModal from '../components/ui/AccessibilityModal.jsx';
import { A11Y_STORAGE_KEY, AccessibilityProvider } from '../context/AccessibilityContext.jsx';
import { extractPaletteFromPixels, namePigment } from '../utils/artworkPalette.js';

describe('artworkPalette', () => {
  it('names common museum pigments accurately', () => {
    expect(namePigment(12, 12, 12)).toBe('Charcoal Black');
    expect(namePigment(248, 244, 236)).toBe('Ivory White');
    expect(namePigment(45, 105, 195)).toBe('Cobalt Blue');
    expect(namePigment(215, 165, 55)).toBe('Ochre Gold');
    expect(namePigment(195, 95, 65)).toBe('Terracotta');
  });

  it('extracts distinct dominant pigments and ignores transparent pixels', () => {
    // 6 blue pixels, 4 gold pixels, 4 transparent pixels
    const pixels = new Uint8ClampedArray([
      40, 100, 195, 255, 42, 102, 192, 255, 38, 98, 198, 255, 41, 101, 194, 255, 40, 99, 196, 255,
      39, 100, 195, 255, 215, 165, 50, 255, 212, 162, 52, 255, 218, 168, 48, 255, 214, 164, 51, 255,
      255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0,
    ]);
    const palette = extractPaletteFromPixels(pixels, 4);
    expect(palette.map((p) => p.name)).toEqual(['Cobalt Blue', 'Ochre Gold']);
    expect(palette[0].share).toBeGreaterThan(palette[1].share);
  });
});

describe('AccessibilityProvider & AccessibilityModal', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.colorMode;
    delete document.documentElement.dataset.highContrast;
    delete document.documentElement.dataset.textScale;
    delete document.documentElement.dataset.reduceMotion;
  });

  it('applies color vision filter, high contrast, text scale, reduce motion, and resets cleanly', async () => {
    const user = userEvent.setup();
    render(
      <AccessibilityProvider>
        <AccessibilityModal open onClose={vi.fn()} />
      </AccessibilityProvider>
    );

    // SVG color vision filters exist in DOM
    expect(document.getElementById('cvd-deuteranopia')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /deuteranopia/i }));
    expect(document.documentElement.dataset.colorMode).toBe('deuteranopia');
    // Enabling a color vision filter automatically activates artwork color descriptions
    expect(screen.getByRole('switch', { name: /artwork color descriptions/i })).toHaveAttribute(
      'aria-checked',
      'true'
    );

    await user.click(screen.getByRole('switch', { name: /high contrast/i }));
    expect(document.documentElement.dataset.highContrast).toBe('true');

    await user.click(screen.getByRole('button', { name: /extra large/i }));
    expect(document.documentElement.dataset.textScale).toBe('xlarge');

    await user.click(screen.getByRole('switch', { name: /reduce motion/i }));
    expect(document.documentElement.dataset.reduceMotion).toBe('true');

    const saved = JSON.parse(localStorage.getItem(A11Y_STORAGE_KEY));
    expect(saved).toMatchObject({
      colorMode: 'deuteranopia',
      highContrast: true,
      textScale: 'xlarge',
      reduceMotion: true,
      colorDescriptions: true,
    });

    await user.click(screen.getByRole('button', { name: /reset all display settings/i }));
    expect(document.documentElement.dataset.colorMode).toBeUndefined();
    expect(document.documentElement.dataset.highContrast).toBeUndefined();
    expect(document.documentElement.dataset.textScale).toBeUndefined();
    expect(document.documentElement.dataset.reduceMotion).toBeUndefined();
  });
});
