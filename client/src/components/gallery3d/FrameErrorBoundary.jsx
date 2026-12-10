// Keeps the scene alive when one artwork image fails to load: that frame is simply skipped.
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
    return this.state.failed ? null : this.props.children;
  }
}
