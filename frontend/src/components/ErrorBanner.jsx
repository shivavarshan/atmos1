import React from 'react';

/**
 * ErrorBanner - Inline error display with retry button
 * Used instead of toasts for non-blocking error messages
 */
export default function ErrorBanner({ error, onRetry, isCached = false }) {
  if (!error) return null;

  return (
    <div
      style={{
        padding: '12px 16px',
        marginBottom: '16px',
        borderRadius: '10px',
        background: 'linear-gradient(90deg, rgba(239, 68, 68, 0.15), rgba(239, 68, 68, 0.05))',
        border: '1px solid rgba(239, 68, 68, 0.3)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '12px'
      }}
    >
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ fontSize: '18px' }}>⚠️</span>
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-main)', marginBottom: '2px' }}>
            {isCached ? 'Offline — showing cached data' : error.message}
          </div>
          {isCached && (
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Last updated: {new Date().toLocaleTimeString()}
            </div>
          )}
        </div>
      </div>
      {onRetry && (
        <button
          className="btn primary"
          onClick={onRetry}
          style={{ padding: '6px 12px', fontSize: '13px' }}
        >
          Retry
        </button>
      )}
    </div>
  );
}

