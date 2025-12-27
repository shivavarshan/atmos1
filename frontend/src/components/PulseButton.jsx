import React, { useState, useEffect, useContext } from 'react';
import API from '../api/api';
import { AuthContext } from '../store/authContext';
import socket from '../sockets/socket';
import { toast } from 'react-toastify';

export default function PulseButton() {
  const { user } = useContext(AuthContext);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Listen for scheduled pulse requests
  useEffect(() => {
    if (!user) return;

    socket.on('pulse_request_start', (data) => {
      toast.info(data.title || 'Pulse check requested', {
        autoClose: 5000
      });
      // Auto-open modal after short delay
      setTimeout(() => setOpen(true), 1000);
    });

    return () => {
      socket.off('pulse_request_start');
    };
  }, [user]);

  // Cooldown countdown timer
  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => setCooldown(s => Math.max(0, s - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleClick = async (value) => {
    if (cooldown > 0) {
      toast.info(`Please wait ${Math.floor(cooldown / 60)}:${(cooldown % 60).toString().padStart(2, '0')} before submitting again`);
      return;
    }

    if (!selected && value) {
      setSelected(value);
    }

    setSubmitting(true);

    try {
      await API.post('/pulse', {
        value: value || selected,
        companyId: user.companyId,
        team: user.team
      });

      toast.success('Pulse submitted — thanks for your feedback!');
      setOpen(false);
      setSelected(null);
      
      // Start client-side cooldown (5 minutes = 300 seconds)
      setCooldown(300);
    } catch (error) {
      console.error('Error submitting pulse:', error);
      if (error.response?.status === 429) {
        // Server-side cooldown response
        const remaining = error.response?.data?.remainingSeconds || 300;
        setCooldown(remaining);
        toast.error(`Please wait ${Math.floor(remaining / 60)} minutes before submitting again`);
      } else {
        toast.error(error.response?.data?.error || 'Failed to submit pulse check');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card">
      <div className="pulse-wrapper">
        <button
          className="pulse-btn btn primary"
          onClick={() => setOpen(true)}
          disabled={cooldown > 0}
          aria-label="Submit pulse check"
        >
          {cooldown > 0
            ? `Submit again in ${Math.floor(cooldown / 60)}:${(cooldown % 60).toString().padStart(2, '0')}`
            : 'Submit Pulse Check'}
        </button>
      </div>

      {open && (
        <div 
          className="modal-overlay" 
          onClick={() => {
            setOpen(false);
            setSelected(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pulse-modal-title"
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="card">
              <div className="card-title" id="pulse-modal-title">How's your workload?</div>
              <div style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 16 }}>
                Your response is anonymous and helps us understand team wellness.
              </div>
              {cooldown > 0 && (
                <div style={{
                  padding: 10,
                  background: 'rgba(239, 68, 68, 0.1)',
                  borderRadius: 8,
                  marginBottom: 16,
                  fontSize: 13,
                  color: 'var(--danger)'
                }}>
                  ⏱️ Please wait {Math.floor(cooldown / 60)}:{(cooldown % 60).toString().padStart(2, '0')} before submitting again.
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                <button
                  className="btn primary"
                  onClick={() => handleClick('light')}
                  disabled={submitting || cooldown > 0}
                  aria-label="Light workload"
                  style={{ flex: 1, minWidth: '100px' }}
                >
                  🟢 Light
                </button>
                <button
                  className="btn"
                  style={{
                    background: 'linear-gradient(90deg, var(--accent-2), var(--accent-3))',
                    color: '#021022',
                    flex: 1,
                    minWidth: '100px'
                  }}
                  onClick={() => handleClick('good')}
                  disabled={submitting || cooldown > 0}
                  aria-label="Good workload"
                >
                  🟡 Good
                </button>
                <button
                  className="btn"
                  style={{
                    background: 'linear-gradient(90deg, var(--accent-3), var(--accent-1))',
                    color: '#021022',
                    flex: 1,
                    minWidth: '100px'
                  }}
                  onClick={() => handleClick('heavy')}
                  disabled={submitting || cooldown > 0}
                  aria-label="Heavy workload"
                >
                  🔴 Heavy
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
                <button 
                  className="btn ghost" 
                  onClick={() => {
                    setOpen(false);
                    setSelected(null);
                  }}
                  aria-label="Close modal"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
