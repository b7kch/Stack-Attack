import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center p-6 bg-[#FFF9F2] text-[#1C1917]">
          <div className="max-w-lg w-full bg-white border border-[#E7E5E4] rounded-2xl p-6 shadow-sm">
            <h2 className="text-base font-bold text-[#E05A47] mb-2">
              {this.props.title || 'Something went wrong'}
            </h2>
            <pre className="text-xs font-mono bg-[#F8F7F4] border border-[#E7E5E4] rounded-xl p-3 overflow-auto whitespace-pre-wrap text-[#1C1917]">
              {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[40px] px-4 rounded-xl bg-[#1C1917] text-white text-xs font-semibold"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
