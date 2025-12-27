import React, { useEffect, useState, useContext } from 'react';
import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend
} from 'chart.js';
import socket from '../sockets/socket';
import API from '../api/api';
import { AuthContext } from '../store/authContext';
import Card from './Card';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function PulseChart() {
  const { user } = useContext(AuthContext);
  const [counts, setCounts] = useState({ light: 0, good: 0, heavy: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || (user.role !== 'manager' && user.role !== 'admin')) {
      return;
    }

    // Load initial pulse aggregate data (manager-only endpoint)
    setLoading(true);
    const params = user.team ? { teamId: user.team } : {};
    API.get('/pulse/aggregate', { params })
      .then(res => {
        setCounts(res.data);
      })
      .catch(err => {
        console.error('Error loading pulse data:', err);
      })
      .finally(() => setLoading(false));

    // Listen for real-time pulse updates via socket
    socket.on('pulse_update', data => {
      setCounts(data);
      setLoading(false);
    });

    return () => {
      socket.off('pulse_update');
    };
  }, [user]);

  const data = {
    labels: ['Light', 'Good', 'Heavy'],
    datasets: [{
      data: [counts.light, counts.good, counts.heavy],
      backgroundColor: [
        '#28a745',
        '#ffc107',
        '#dc3545'
      ],
      borderWidth: 2,
      borderColor: 'transparent'
    }]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: 'var(--text-main)',
          padding: 15,
          font: {
            size: 13
          }
        }
      },
      tooltip: {
        callbacks: {
          label: function(context) {
            const label = context.label || '';
            const value = context.parsed || 0;
            const total = counts.light + counts.good + counts.heavy;
            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
            return `${label}: ${value} (${percentage}%)`;
          }
        },
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: 'var(--text-main)',
        bodyColor: 'var(--text-main)'
      }
    }
  };

  if (loading) {
    return (
      <Card title="Team Pulse">
        <div className="pulse-card">
          <div className="skeleton" style={{ width: '100%', height: '200px' }}></div>
        </div>
      </Card>
    );
  }

  return (
    <Card title="Team Pulse">
      <div className="pulse-card">
        {counts.light + counts.good + counts.heavy > 0 ? (
          <Doughnut data={data} options={options} />
        ) : (
          <div className="hint">No pulse data yet</div>
        )}
      </div>
      <div style={{ marginTop: '20px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'space-around', marginBottom: '10px' }}>
          <div>
            <strong style={{ color: '#28a745' }}>Light:</strong> {counts.light}
          </div>
          <div>
            <strong style={{ color: '#ffc107' }}>Good:</strong> {counts.good}
          </div>
          <div>
            <strong style={{ color: '#dc3545' }}>Heavy:</strong> {counts.heavy}
          </div>
        </div>
        <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          <strong>Total:</strong> {counts.light + counts.good + counts.heavy}
        </div>
      </div>
    </Card>
  );
}
