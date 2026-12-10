// Keeps the scene alive when one artwork image fails to load: renders the fallback (a placeholder frame) instead.
import { Component } from 'react';

export default class FrameErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn('Artwork image could not be loaded:', error);
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
