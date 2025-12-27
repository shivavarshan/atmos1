import React, { useState, useContext } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { AuthContext } from '../store/authContext';
import useFetchWithRetry from '../hooks/useFetchWithRetry';
import ErrorBanner from './ErrorBanner';
import SkeletonLoader from './SkeletonLoader';
import Card from './Card';
import { showToast } from './ToastManager';
import API from '../api/api';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

export default function PulseHistory() {
  const { user } = useContext(AuthContext);
  const [dateRange, setDateRange] = useState({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    to: new Date().toISOString().split('T')[0]
  });

  // Fetch pulse history with retry
  const { data: historyData, loading, error, retry, isCached } = useFetchWithRetry(
    '/pulse/history',
    {
      params: {
        companyId: user?.companyId,
        teamId: user?.role === 'manager' ? user?.team : undefined,
        from: dateRange.from,
        to: dateRange.to
      },
      enabled: !!user && (user.role === 'manager' || user.role === 'admin')
    }
  );

  const history = historyData?.daily || [];
  const totals = historyData?.totals || { light: 0, good: 0, heavy: 0, total: 0 };

  const handleExport = async () => {
    try {
      const res = await API.get('/pulse/export', {
        params: {
          companyId: user.companyId,
          teamId: user.role === 'manager' ? user.team : undefined,
          from: dateRange.from,
          to: dateRange.to
        },
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `pulse-export-${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast('Export downloaded successfully', 'success');
    } catch (error) {
      showToast(
        error.response?.data?.message || 'Failed to export data',
        'error'
      );
    }
  };

  const chartData = {
    labels: history.map(h => h.date),
    datasets: [
      {
        label: 'Light',
        data: history.map(h => h.light),
        borderColor: '#6ee7b7',
        backgroundColor: 'rgba(110, 231, 183, 0.1)',
        tension: 0.4
      },
      {
        label: 'Good',
        data: history.map(h => h.good),
        borderColor: '#7dd3fc',
        backgroundColor: 'rgba(125, 211, 252, 0.1)',
        tension: 0.4
      },
      {
        label: 'Heavy',
        data: history.map(h => h.heavy),
        borderColor: '#ef4444',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        tension: 0.4
      }
    ]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          color: 'var(--text-main)'
        }
      },
      title: {
        display: true,
        text: 'Pulse History Over Time',
        color: 'var(--text-main)'
      }
    },
    scales: {
      x: {
        ticks: { color: 'var(--text-muted)' },
        grid: { color: 'rgba(255,255,255,0.05)' }
      },
      y: {
        beginAtZero: true,
        ticks: { color: 'var(--text-muted)' },
        grid: { color: 'rgba(255,255,255,0.05)' }
      }
    }
  };

  if (!user || (user.role !== 'manager' && user.role !== 'admin')) {
    return null;
  }

  return (
    <Card
      title="Pulse History"
      action={
        <button className="btn primary" onClick={handleExport} disabled={loading || history.length === 0}>
          Export CSV
        </button>
      }
    >
      <ErrorBanner error={error} onRetry={retry} isCached={isCached} />

      <div style={{ marginBottom: 16, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 150 }}>
          <label style={{ display: 'block', fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
            From:
          </label>
          <input
            type="date"
            className="input"
            value={dateRange.from}
            onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
          />
        </div>
        <div style={{ flex: 1, minWidth: 150 }}>
          <label style={{ display: 'block', fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
            To:
          </label>
          <input
            type="date"
            className="input"
            value={dateRange.to}
            onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
          />
        </div>
        <button
          className="btn ghost"
          onClick={retry}
          style={{ marginTop: 20 }}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <SkeletonLoader count={3} height={200} />
      ) : history.length === 0 ? (
        <div className="hint" style={{ textAlign: 'center', padding: '40px' }}>
          No pulse data for selected date range
        </div>
      ) : (
        <>
          <div style={{ height: '300px', marginBottom: 20 }}>
            <Line data={chartData} options={options} />
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>Showing {history.length} days of data</div>
            {totals.total > 0 && (
              <div>
                Total: {totals.light} Light, {totals.good} Good, {totals.heavy} Heavy
              </div>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
