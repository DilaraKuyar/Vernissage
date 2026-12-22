// Keeps the 3D gallery alive when an artwork image fails transiently:
// clears drei's cached error for that texture URL and retries up to 2 times with backoff before
// falling back to MissingImageFrame ("Image unavailable").
import { Component } from 'react';
import { useTexture } from '@react-three/drei';
import { resolveImageUrl } from './utils/artworkInfo.js';

const MAX_RETRIES = 2;
const RETRY_DELAYS_MS = [1200, 2800];

export default class FrameErrorBoundary extends Component {
  state = { failed: false, retries: 0, retrying: false };
  timer = null;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prevProps) {
    if (prevProps.imageUrl !== this.props.imageUrl) {
      clearTimeout(this.timer);
      this.timer = null;
      this.setState({ failed: false, retries: 0, retrying: false });
    }
  }

  componentDidCatch(error) {
    console.warn('Artwork image could not be loaded:', error);
    const { retries } = this.state;
    if (retries < MAX_RETRIES) {
      const delay = RETRY_DELAYS_MS[retries] ?? 2000;
      const resolved = resolveImageUrl(this.props.imageUrl);
      this.setState({ retrying: true });
      clearTimeout(this.timer);
      this.timer = setTimeout(() => {
        if (resolved) {
          try {
            useTexture.clear(resolved);
          } catch {
            // ignore cache clear errors
          }
        }
        this.setState((prev) => ({
          failed: false,
          retrying: false,
          retries: prev.retries + 1,
        }));
      }, delay);
    }
  }

  componentWillUnmount() {
    clearTimeout(this.timer);
  }

  render() {
    if (this.state.failed) {
      return this.state.retrying ? null : (this.props.fallback ?? null);
    }
    return this.props.children;
  }
}
