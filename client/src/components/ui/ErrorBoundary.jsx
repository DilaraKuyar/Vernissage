// Top-level error boundary and router error fallback so an unexpected render crash shows a clean
// recovery screen in the museum theme instead of a blank page or React Router's raw error screen.
import { Component } from 'react';

export function ErrorFallback() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-cream p-6">
      <div className="max-w-md border border-cream-dark bg-cream p-8 text-center shadow-xl">
        <p className="text-xs font-medium tracking-widest text-brass uppercase">Vernissage</p>
        <h1 className="mt-2 font-serif text-3xl text-ink">Something went wrong</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          An unexpected error interrupted this page. Try reloading, or return to the home page.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-cream transition hover:bg-ink/85"
          >
            Reload page
          </button>
          <button
            type="button"
            onClick={() => window.location.assign('/')}
            className="rounded-full border border-cream-dark px-5 py-2.5 text-sm font-medium text-ink transition hover:bg-cream-dark/60"
          >
            Go to home
          </button>
        </div>
      </div>
    </main>
  );
}

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Application crashed:', error, info?.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <ErrorFallback />;
  }
}
