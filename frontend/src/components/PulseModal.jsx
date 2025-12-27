import React, { useState, useEffect } from 'react';
import API from '../api/api';
import { useContext } from 'react';
import { AuthContext } from '../store/authContext';
import { toast } from 'react-toastify';

export default function PulseModal({ onClose }) {
  const { user } = useContext(AuthContext);
  const [selected, setSelected] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const submit = async (value) => {
    if (cooldown) {
      toast.info('Please wait before submitting another pulse check');
      return;
    }

    if (!selected) {
      toast.error('Please select a workload level');
      return;
    }

    setSubmitting(true);

    try {
      await API.post('/pulse', {
        value,
        companyId: user.companyId,
        team: user.team
      });

      toast.success('Pulse submitted — thanks for your feedback!');
      
      // Cooldown for 5 minutes
      setCooldown(true);
      setTimeout(() => {
        setCooldown(false);
      }, 5 * 60 * 1000);

      toast.success('Pulse submitted — thanks for your feedback!');
      onClose();
    } catch (error) {
      console.error('Error submitting pulse:', error);
      if (error.response?.status === 429) {
        // Server-side cooldown
        const remaining = error.response?.data?.remainingSeconds || 300;
        setCooldown(true);
        setRemainingSeconds(remaining);
        toast.error(`Please wait ${Math.floor(remaining / 60)} minutes before submitting again`);
      } else {
        toast.error(error.response?.data?.error || 'Failed to submit pulse check');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Countdown timer
  useEffect(() => {
    if (cooldown && remainingSeconds > 0) {
      const timer = setInterval(() => {
        setRemainingSeconds(prev => {
          if (prev <= 1) {
            setCooldown(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [cooldown, remainingSeconds]);

  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h3>How's your workload?</h3>
        <p style={{ marginBottom: '20px', color: '#6b7280', fontSize: '14px' }}>
          Your response is anonymous and helps us understand team wellness.
        </p>
        {cooldown && remainingSeconds > 0 && (
          <div style={{
            padding: '10px',
            background: '#fef3c7',
            borderRadius: '8px',
            marginBottom: '15px',
            fontSize: '13px',
            color: '#92400e'
          }}>
            ⏱️ Please wait {Math.floor(remainingSeconds / 60)}:{(remainingSeconds % 60).toString().padStart(2, '0')} before submitting again.
          </div>
        )}
        <div className="pulse-options">
          <div
            className={`pulse-option light ${selected === 'light' ? 'selected' : ''}`}
            onClick={() => !cooldown && setSelected('light')}
            style={{ cursor: cooldown ? 'not-allowed' : 'pointer', opacity: cooldown ? 0.6 : 1 }}
          >
            🟢 Light
          </div>
          <div
            className={`pulse-option good ${selected === 'good' ? 'selected' : ''}`}
            onClick={() => !cooldown && setSelected('good')}
            style={{ cursor: cooldown ? 'not-allowed' : 'pointer', opacity: cooldown ? 0.6 : 1 }}
          >
            🟡 Good
          </div>
          <div
            className={`pulse-option heavy ${selected === 'heavy' ? 'selected' : ''}`}
            onClick={() => !cooldown && setSelected('heavy')}
            style={{ cursor: cooldown ? 'not-allowed' : 'pointer', opacity: cooldown ? 0.6 : 1 }}
          >
            🔴 Heavy
          </div>
        </div>
        <div className="modal-buttons">
          <button
            className="btn btn-primary"
            onClick={() => submit(selected)}
            disabled={!selected || submitting || cooldown}
          >
            {submitting ? 'Submitting...' : 'Submit'}
          </button>
          <button
            className="btn btn-ghost"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
