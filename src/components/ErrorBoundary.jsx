import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Something went wrong.',
    };
  }

  componentDidCatch(error, info) {
    console.error('Application error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: '#000000',
            color: '#f8fafc',
            textAlign: 'center',
            fontFamily: 'inherit',
          }}
        >
          <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>
            Something went wrong
          </h2>
          <p style={{ fontSize: '14px', opacity: 0.72, maxWidth: '380px', marginBottom: '18px' }}>
            Please refresh to recover your workspace. Your saved records remain safe.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              background: '#3be166',
              color: '#000000',
              border: 'none',
              borderRadius: '999px',
              padding: '10px 22px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reload App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
