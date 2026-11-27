import { createPalette, supportsColor } from './palette.js';

describe('createPalette', () => {
  it('returns text unchanged when colours are off', () => {
    const palette = createPalette(false);
    expect(palette.rateGood(' 100.0% ')).toBe(' 100.0% ');
    expect(palette.border('│')).toBe('│');
  });

  it('wraps text in escape codes when colours are on, and always resets afterwards', () => {
    const styled = createPalette(true).rateBad(' 10.0% ');
    expect(styled.startsWith('\u001B[')).toBe(true);
    expect(styled.endsWith('\u001B[0m')).toBe(true);
    expect(styled).toContain(' 10.0% ');
  });
});

describe('supportsColor', () => {
  it('uses colours in an interactive terminal', () => {
    expect(supportsColor({ TERM: 'xterm-256color' }, true)).toBe(true);
  });

  it('does not use colours when output is piped or redirected', () => {
    expect(supportsColor({}, false)).toBe(false);
  });

  it('does not use colours in a dumb terminal', () => {
    expect(supportsColor({ TERM: 'dumb' }, true)).toBe(false);
  });

  it('NO_COLOR switches colours off, even in a terminal', () => {
    expect(supportsColor({ NO_COLOR: '1' }, true)).toBe(false);
  });

  it('FORCE_COLOR switches colours on, even when piped, unless it is 0', () => {
    expect(supportsColor({ FORCE_COLOR: '1' }, false)).toBe(true);
    expect(supportsColor({ FORCE_COLOR: '0' }, true)).toBe(false);
  });
});
