import React, { useState, useContext } from 'react';
import { AuthContext } from '../store/authContext';
import useFetchWithRetry from '../hooks/useFetchWithRetry';
import ErrorBanner from './ErrorBanner';
import SkeletonLoader from './SkeletonLoader';
import Card from './Card';
import { showToast } from './ToastManager';
import API from '../api/api';

export default function SchedulesPanel() {
  const { user } = useContext(AuthContext);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    cronExpression: '',
    active: true
  });

  // Fetch schedules with retry
  const { data: schedules = [], loading, error, retry, isCached } = useFetchWithRetry(
    '/pulse/schedules',
    {
      params: {
        companyId: user?.companyId,
        teamId: user?.role === 'manager' ? user?.team : undefined
      },
      enabled: !!user && (user.role === 'manager' || user.role === 'admin')
    }
  );

  // Ensure schedules is always an array (some fetch hooks may return null)
  const scheduleList = Array.isArray(schedules) ? schedules : [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.title || !formData.cronExpression) {
      showToast('Please fill in all fields', 'error');
      return;
    }

    try {
      await API.post('/pulse/schedules', {
        ...formData,
        companyId: user.companyId,
        team: user.team
      });
      
      showToast('Schedule created successfully', 'success');
      setShowForm(false);
      setFormData({ title: '', cronExpression: '', active: true });
      
      // Refetch schedules
      retry();
    } catch (error) {
      showToast(
        error.response?.data?.message || 'Failed to create schedule',
        'error'
      );
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this schedule?')) return;

    try {
      await API.delete(`/pulse/schedules/${id}`);
      showToast('Schedule deleted successfully', 'success');
      retry(); // Refetch
    } catch (error) {
      showToast(
        error.response?.data?.message || 'Failed to delete schedule',
        'error'
      );
    }
  };

  const cronExamples = [
    { label: 'Daily at 9 AM', value: '0 9 * * *' },
    { label: 'Every Monday at 9 AM', value: '0 9 * * 1' },
    { label: 'Every Friday at 5 PM', value: '0 17 * * 5' },
    { label: 'Every hour', value: '0 * * * *' }
  ];

  if (!user || (user.role !== 'manager' && user.role !== 'admin')) {
    return null; // Not visible to employees
  }

  return (
    <Card
      title="Scheduled Pulse Campaigns"
      action={
        !showForm ? (
          <button className="btn primary" onClick={() => setShowForm(true)}>
            + New Schedule
          </button>
        ) : null
      }
    >
      <ErrorBanner error={error} onRetry={retry} isCached={isCached} />

      {showForm && (
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12, marginBottom: 16, padding: 16, background: 'rgba(255,255,255,0.02)', borderRadius: '10px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: 'var(--text-muted)' }}>
              Title:
            </label>
            <input
              type="text"
              className="input"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g., Daily Standup Pulse"
              required
            />
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: 'var(--text-muted)' }}>
              Cron Expression:
            </label>
            <input
              type="text"
              className="input"
              value={formData.cronExpression}
              onChange={(e) => setFormData({ ...formData, cronExpression: e.target.value })}
              placeholder="0 9 * * *"
              required
            />
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
              Format: minute hour day month dayOfWeek
            </div>
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {cronExamples.map(ex => (
                <button
                  key={ex.value}
                  type="button"
                  className="btn ghost"
                  onClick={() => setFormData({ ...formData, cronExpression: ex.value })}
                  style={{ fontSize: 12, textAlign: 'left', padding: '6px 10px' }}
                >
                  {ex.label}: <code>{ex.value}</code>
                </button>
              ))}
            </div>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              id="active"
              checked={formData.active}
              onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
            />
            <label htmlFor="active" style={{ fontSize: 13, color: 'var(--text-main)' }}>
              Active
            </label>
          </div>
          
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" className="btn primary">
              Create Schedule
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setShowForm(false);
                setFormData({ title: '', cronExpression: '', active: true });
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <SkeletonLoader count={2} height={80} />
      ) : scheduleList.length === 0 ? (
        <div className="hint" style={{ textAlign: 'center', padding: '30px' }}>
          No schedules yet. Create one to automatically request pulse checks.
        </div>
      ) : (
        <div className="feed-list">
          {scheduleList.map(schedule => (
            <div
              key={schedule._id}
              className="feed-item"
            >
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 6 }}>
                  <div style={{ fontWeight: 700 }}>
                    {schedule.title}
                    {schedule.active ? (
                      <span style={{ marginLeft: 8, color: 'var(--accent-1)', fontSize: 12 }}>● Active</span>
                    ) : (
                      <span style={{ marginLeft: 8, color: 'var(--text-muted)', fontSize: 12 }}>○ Inactive</span>
                    )}
                  </div>
                  <button
                    className="btn ghost"
                    onClick={() => handleDelete(schedule._id)}
                    style={{ padding: '4px 8px', fontSize: 12, color: 'var(--danger)' }}
                  >
                    Delete
                  </button>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
                  Cron: <code>{schedule.cronExpression}</code>
                </div>
                {schedule.team && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Team: {schedule.team?.name || schedule.team}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

