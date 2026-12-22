import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Непредвиденная ошибка интерфейса',
    };
  }

  private handleEmergencyExport = () => {
    try {
      const raw = localStorage.getItem('kopilka_kv_budget-doc-v1');
      if (!raw) return;
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kopilka-emergency-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore emergency export errors
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          background: 'var(--bg-canvas, #f2f2f7)',
          color: 'var(--text-primary, #111)',
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: '100%',
            padding: 24,
            borderRadius: 16,
            background: 'var(--bg-surface, #fff)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <h1 style={{ margin: 0, fontSize: 20 }}>Что-то пошло не так</h1>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary, #555)' }}>
            Локальные данные не потеряны. Попробуй перезагрузить страницу или сохранить резервную
            копию JSON перед очисткой.
          </p>
          <code
            style={{
              fontSize: 12,
              padding: '8px 10px',
              borderRadius: 8,
              background: 'var(--bg-surface-secondary, #f2f2f7)',
              wordBreak: 'break-word',
            }}
          >
            {this.state.message}
          </code>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Перезагрузить
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={this.handleEmergencyExport}
            >
              Скачать бэкап JSON
            </button>
          </div>
        </div>
      </div>
    );
  }
}
