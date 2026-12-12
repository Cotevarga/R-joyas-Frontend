// Runtime validation coverage for: visible fallback after an uncaught render error.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ErrorBoundary from '../src/ErrorBoundary.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ErrorBoundary', () => {
  it('shows a recoverable message instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function BrokenView() {
      throw new Error('render failed');
    }

    render(<ErrorBoundary><BrokenView /></ErrorBoundary>);
    expect(screen.getByRole('alert').textContent).toContain('No pudimos cargar R Joyas de Plata');
  });
});
