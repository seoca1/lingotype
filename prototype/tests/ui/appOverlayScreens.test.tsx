/**
 * Regression: the header buttons on the menu (Settings / Options / Badges) must
 * actually open their screens. They used to set state that was never rendered
 * because the `phase === 'menu'` branch returned first, so the buttons looked
 * dead and the stale flag hijacked the next navigation.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { App } from '../../src/App.js';

let container: HTMLDivElement;
let root: Root;

function clickByText(text: RegExp) {
  const el = [...container.querySelectorAll('button')].find((b) =>
    text.test(b.textContent ?? '')
  );
  expect(el, `button matching ${text}`).toBeTruthy();
  act(() => {
    el!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

function clickByLabel(label: string) {
  const el = [...container.querySelectorAll('button')].find(
    (b) => b.getAttribute('aria-label') === label
  );
  expect(el, `button with aria-label ${label}`).toBeTruthy();
  act(() => {
    el!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<App />));
  // first visit shows the tutorial; skip it, then enter the English menu
  const skip = [...container.querySelectorAll('button')].find((b) =>
    /건너뛰기|Skip/.test(b.textContent ?? '')
  );
  if (skip) {
    act(() => {
      skip.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  }
  clickByText(/English/);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('menu header buttons open their screens', () => {
  it('Settings opens the native-language screen', () => {
    clickByLabel('Settings');
    expect(container.textContent).toContain('Native Language');
  });

  it('Options opens the options screen', () => {
    clickByLabel('Options');
    expect(container.textContent).toContain('Difficulty');
  });

  it('Badges opens the badge collection', () => {
    clickByLabel('Badges: 0 of 12 unlocked');
    expect(container.textContent).toContain('unlocked');
  });
});
