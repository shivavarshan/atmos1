import React, { useEffect, useState } from 'react';
import socket from '../sockets/socket';
import API from '../api/api';
import { useContext } from 'react';
import { AuthContext } from '../store/authContext';
import { toast } from 'react-toastify';
import Card from './Card';

export default function KudosFeed() {
  const { user } = useContext(AuthContext);
  const [items, setItems] = useState([]);
  const [toUser, setToUser] = useState('');
  const [message, setMessage] = useState('');
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Load users for dropdown - filter by team if manager
  useEffect(() => {
    if (!user) return;

    setLoadingUsers(true);
    const params = user.role === 'manager' && user.team 
      ? { teamId: user.team } 
      : {};
    
    API.get('/users', { params })
      .then(res => {
        const filteredUsers = res.data.filter(u => u._id !== user._id);
        setUsers(filteredUsers);
      })
      .catch(err => {
        console.error('Error loading users:', err);
        toast.error('Failed to load users');
      })
      .finally(() => setLoadingUsers(false));
  }, [user]);

  // Load initial kudos and set up socket listeners
  useEffect(() => {
    if (!user) return;

    // Load initial kudos
    API.get('/kudos')
      .then(res => setItems(res.data))
      .catch(err => {
        console.error('Error loading kudos:', err);
        toast.error('Failed to load kudos');
      });

    // Listen for new kudos via socket
    socket.on('new_kudos', k => {
      setItems(prev => {
        const exists = prev.find(p => p._id === k._id);
        if (exists) return prev;
        return [k, ...prev].slice(0, 50);
      });
    });

    // Listen for kudos updates
    socket.on('kudos_updated', k => {
      setItems(prev => prev.map(item => item._id === k._id ? k : item));
    });

    // Listen for kudos deletions
    socket.on('kudos_deleted', ({ id }) => {
      setItems(prev => prev.filter(item => item._id !== id));
    });

    return () => {
      socket.off('new_kudos');
      socket.off('kudos_updated');
      socket.off('kudos_deleted');
    };
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Client-side validation
    if (!toUser && !editingId) {
      setError('Please select a recipient');
      return;
    }

    if (!message || message.trim().length < 3) {
      setError('Please enter a message (at least 3 characters)');
      return;
    }

    setSubmitting(true);

    try {
      if (editingId) {
        // Update existing kudos
        const res = await API.put(`/kudos/${editingId}`, {
          message: message.trim()
        });

        setItems(prev => prev.map(item => item._id === editingId ? res.data : item));
        toast.success('Kudos updated successfully!');
        setEditingId(null);
      } else {
        // Create new kudos - Optimistic UI
        const recipient = users.find(u => u._id === toUser);
        const optimistic = {
          _id: 'temp-' + Date.now(),
          from: { name: user.name },
          to: { name: recipient?.name || 'Unknown' },
          message: message.trim(),
          createdAt: new Date().toISOString(),
          pending: true
        };

        setItems(prev => [optimistic, ...prev]);

        const res = await API.post('/kudos', {
          to: toUser,
          message: message.trim(),
          companyId: user.companyId
        });

        // Replace optimistic item with server response
        setItems(prev =>
          prev.map(item => (item._id === optimistic._id ? res.data : item))
        );
        toast.success('Kudos sent successfully!');
      }

      // Clear form
      setMessage('');
      setToUser('');
      setShowForm(false);
    } catch (error) {
      console.error('Error submitting kudos:', error);
      if (!editingId) {
        // Rollback optimistic UI on error
        setItems(prev => prev.filter(item => !item.pending || item._id !== 'temp-' + Date.now()));
      }
      toast.error(error.response?.data?.error || 'Failed to save kudos');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (kudos) => {
    setEditingId(kudos._id);
    setMessage(kudos.message);
    setToUser(kudos.to._id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this kudos?')) return;

    try {
      await API.delete(`/kudos/${id}`);
      setItems(prev => prev.filter(item => item._id !== id));
      toast.success('Kudos deleted successfully');
    } catch (error) {
      console.error('Error deleting kudos:', error);
      toast.error(error.response?.data?.error || 'Failed to delete kudos');
    }
  };

  const canEditOrDelete = (kudos) => {
    return kudos.from?._id === user?._id || user?.role === 'admin' || user?.role === 'manager';
  };

  return (
    <Card
      title="Kudos Feed"
      action={
        !showForm ? (
          <button className="btn primary" onClick={() => setShowForm(true)}>
            Give Kudos
          </button>
        ) : null
      }
    >
      {showForm && (
        <form onSubmit={handleSubmit} className="form-grid">
          {!editingId && (
            <select
              value={toUser}
              onChange={(e) => {
                setToUser(e.target.value);
                setError('');
              }}
              className="select"
              disabled={loadingUsers || submitting}
              required
            >
              <option value="" disabled>
                {loadingUsers ? 'Loading users...' : 'Select a user'}
              </option>
              {users.map(u => (
                <option key={u._id} value={u._id}>
                  {u.name} {u.email ? `(${u.email})` : ''}
                </option>
              ))}
            </select>
          )}
          {error && !toUser && !editingId && <span className="error-message">{error}</span>}
          
          <textarea
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setError('');
            }}
            placeholder="Write a short appreciation..."
            className="input"
            rows={3}
            disabled={submitting}
            required
            minLength={3}
          />
          {error && (!message || message.trim().length < 3) && (
            <span className="error-message">{error}</span>
          )}

          <div className="form-actions">
            <button 
              className="btn primary" 
              type="submit" 
              disabled={submitting || (!toUser && !editingId) || !message.trim() || message.trim().length < 3}
            >
              {submitting ? (editingId ? 'Updating...' : 'Sending...') : (editingId ? 'Update' : 'Submit')}
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setShowForm(false);
                setMessage('');
                setToUser('');
                setEditingId(null);
                setError('');
              }}
              disabled={submitting}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="feed-list">
        {items.length === 0 && <div className="hint">No kudos yet. Be the first to give kudos!</div>}
        {items.map(k => (
          <div 
            key={k._id} 
            className={`feed-item ${k.pending ? 'pending' : ''}`}
          >
            <div className="avatar">
              {k.to?.name ? k.to.name.charAt(0).toUpperCase() : 'A'}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontWeight: 700 }}>
                  {k.from?.name || 'Anonymous'} → {k.to?.name || 'Unknown'}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <div className="time">
                    {new Date(k.createdAt || Date.now()).toLocaleTimeString()}
                  </div>
                  {canEditOrDelete(k) && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className="btn ghost"
                        onClick={() => handleEdit(k)}
                        style={{ padding: '4px 8px', fontSize: '12px' }}
                        title="Edit"
                      >
                        ✏️
                      </button>
                      <button
                        className="btn ghost"
                        onClick={() => handleDelete(k._id)}
                        style={{ padding: '4px 8px', fontSize: '12px', color: 'var(--danger)' }}
                        title="Delete"
                      >
                        🗑️
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div style={{ marginTop: 6, color: 'var(--text-main)' }}>{k.message}</div>
              {k.tags?.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  {k.tags.map(t => (
                    <span key={t} className="tag">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
