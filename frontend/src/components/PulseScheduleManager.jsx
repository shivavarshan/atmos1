import React, { useEffect, useState, useContext } from 'react';
import { AuthContext } from '../store/authContext';
import API from '../api/api';
import { toast } from 'react-toastify';

export default function PulseScheduleManager() {
  const { user } = useContext(AuthContext);
  const [schedules, setSchedules] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    cronExpression: '',
    active: true
  });

  useEffect(() => {
    loadSchedules();
  }, [user]);

  const loadSchedules = async () => {
    try {
      const res = await API.get('/pulse/schedule');
      setSchedules(res.data);
    } catch (error) {
      console.error('Error loading schedules:', error);
      toast.error('Failed to load schedules');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await API.post('/pulse/schedule', {
        ...formData,
        companyId: user.companyId
      });
      toast.success('Schedule created');
      setShowForm(false);
      setFormData({ title: '', cronExpression: '', active: true });
      loadSchedules();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to create schedule');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this schedule?')) return;
    
    try {
      await API.delete(`/pulse/schedule/${id}`);
      toast.success('Schedule deleted');
      loadSchedules();
    } catch (error) {
      toast.error('Failed to delete schedule');
    }
  };

  const cronExamples = [
    { label: 'Daily at 9 AM', value: '0 9 * * *' },
    { label: 'Every Monday at 9 AM', value: '0 9 * * 1' },
    { label: 'Every Friday at 5 PM', value: '0 17 * * 5' },
    { label: 'Every hour', value: '0 * * * *' }
  ];

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
        <h2>Scheduled Pulse Campaigns</h2>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ New Schedule'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} style={{ marginBottom: '20px', padding: '15px', background: '#f8fafc', borderRadius: '8px' }}>
          <div className="form-group">
            <label>Title:</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g., Daily Standup Pulse"
              required
            />
          </div>
          <div className="form-group">
            <label>Cron Expression:</label>
            <input
              type="text"
              value={formData.cronExpression}
              onChange={(e) => setFormData({ ...formData, cronExpression: e.target.value })}
              placeholder="0 9 * * *"
              required
            />
            <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
              Format: minute hour day month dayOfWeek
            </div>
            <div style={{ marginTop: '8px' }}>
              <strong>Examples:</strong>
              {cronExamples.map(ex => (
                <button
                  key={ex.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, cronExpression: ex.value })}
                  style={{
                    display: 'block',
                    margin: '4px 0',
                    padding: '4px 8px',
                    background: 'white',
                    border: '1px solid #e6e9ef',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '12px'
                  }}
                >
                  {ex.label}: {ex.value}
                </button>
              ))}
            </div>
          </div>
          <div className="form-group">
            <label>
              <input
                type="checkbox"
                checked={formData.active}
                onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
              />
              {' '}Active
            </label>
          </div>
          <button type="submit" className="btn btn-primary">
            Create Schedule
          </button>
        </form>
      )}

      <div>
        {schedules.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
            No schedules yet. Create one to automatically request pulse checks.
          </div>
        ) : (
          schedules.map(schedule => (
            <div
              key={schedule._id}
              style={{
                padding: '15px',
                marginBottom: '10px',
                background: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid #e6e9ef'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div>
                  <div style={{ fontWeight: '600', marginBottom: '4px' }}>
                    {schedule.title}
                    {schedule.active ? (
                      <span style={{ marginLeft: '8px', color: '#00c48c', fontSize: '12px' }}>● Active</span>
                    ) : (
                      <span style={{ marginLeft: '8px', color: '#6b7280', fontSize: '12px' }}>○ Inactive</span>
                    )}
                  </div>
                  <div style={{ fontSize: '13px', color: '#6b7280', marginBottom: '4px' }}>
                    Cron: <code>{schedule.cronExpression}</code>
                  </div>
                  {schedule.team && (
                    <div style={{ fontSize: '12px', color: '#6b7280' }}>
                      Team: {schedule.team.name || schedule.team}
                    </div>
                  )}
                </div>
                <button
                  className="btn btn-danger"
                  onClick={() => handleDelete(schedule._id)}
                  style={{ fontSize: '12px', padding: '6px 12px' }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

