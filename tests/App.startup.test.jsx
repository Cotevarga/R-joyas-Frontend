// Runtime validation coverage for: initial React rendering in StrictMode.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import App from '../src/App.jsx';
import ErrorBoundary from '../src/ErrorBoundary.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('application startup', () => {
  it('renders the home page in React StrictMode even when persisted state is malformed', async () => {
    localStorage.setItem('rjoyas_user', '{invalid json');
    localStorage.setItem('rjoyas_cart', '{invalid json');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => []
    }));

    render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>);
    expect(await screen.findByRole('heading', { name: 'Joyas para atesorar' })).toBeTruthy();
    expect(screen.getByRole('search')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Buscar en la tienda' })).toBeTruthy();
  });
});
