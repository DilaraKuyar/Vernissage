// Catches errors that break the whole 3D view (e.g. WebGL could not start) and shows a readable card
// instead of a blank page; offers the onExit action (back to the list view) when the page provides one.
import { Component } from 'react';

export default class SceneErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('3D gallery crashed:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { onExit } = this.props;
    // z-50 keeps this card above the loading screen (z-40), which never finishes when WebGL is missing.
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-cream p-6">
        <div className="max-w-sm border border-cream-dark bg-cream p-8 text-center shadow-xl">
          <h2 className="font-serif text-2xl text-ink">The 3D room could not open</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            Your browser or device may not support 3D graphics. You can still visit the exhibition
            in the list view.
          </p>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="mt-6 bg-ink px-6 py-2.5 text-sm tracking-wide text-cream transition hover:bg-ink/85"
            >
              Back to list view
            </button>
          )}
        </div>
      </div>
    );
  }
}
