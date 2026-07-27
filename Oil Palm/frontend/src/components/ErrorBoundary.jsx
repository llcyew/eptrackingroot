import React from 'react';
import { Warning, ArrowClockwise } from '@phosphor-icons/react';
import { motion } from 'framer-motion';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  resetError = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-[100dvh] items-center justify-center p-4 bg-gradient-to-br from-slate-50 to-slate-100">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center max-w-md"
          >
            <Warning size={64} weight="duotone" className="mx-auto mb-4 text-rose-500" />
            <h1 className="text-2xl font-bold text-slate-900 mb-2 tracking-tighter">Oops, something went wrong</h1>
            <p className="text-sm text-slate-600 mb-6">The app encountered an unexpected error. Try reloading the page.</p>
            {this.state.error && (
              <div className="mb-6 p-4 bg-rose-50 rounded-2xl border border-rose-100 text-left">
                <p className="text-xs font-mono text-rose-700 break-words">{this.state.error.message}</p>
              </div>
            )}
            <div className="flex gap-3 justify-center">
              <button
                onClick={this.resetError}
                className="px-6 py-3 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-colors inline-flex items-center gap-2"
              >
                <ArrowClockwise size={18} weight="bold" />
                Try Again
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-6 py-3 bg-slate-200 text-slate-700 rounded-2xl font-bold hover:bg-slate-300 transition-colors"
              >
                Reload Page
              </button>
            </div>
          </motion.div>
        </div>
      );
    }

    return this.props.children;
  }
}
