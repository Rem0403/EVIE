import { Component } from 'react';
import { finishSplash } from '../lib/splash.js';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(error, info);
    finishSplash({ skip: true }); // or the message would be behind it
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="center">
        <p>Something went wrong. Reload to try again.</p>
        <button className="btn primary" onClick={() => location.reload()}>Reload</button>
      </div>
    );
  }
}
