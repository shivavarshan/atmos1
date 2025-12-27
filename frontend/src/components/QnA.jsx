import React, { useState, useEffect } from 'react';
import socket from '../sockets/socket';
import API from '../api/api';
import { useContext } from 'react';
import { AuthContext } from '../store/authContext';
import { toast } from 'react-toastify';
import Card from './Card';

export default function QnA() {
  const { user } = useContext(AuthContext);
  const [questions, setQuestions] = useState([]);
  const [questionText, setQuestionText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [upvoted, setUpvoted] = useState(new Set());

  // Load initial questions and set up socket listeners
  useEffect(() => {
    if (!user) return;

    // Load initial questions
    API.get('/qna')
      .then(res => {
        const sorted = res.data.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
        setQuestions(sorted);
      })
      .catch(err => {
        console.error('Error loading questions:', err);
        toast.error('Failed to load questions');
      });

    // Listen for new questions via socket
    socket.on('question_submitted', q => {
      setQuestions(prev => {
        const exists = prev.find(p => p._id === q._id);
        if (exists) return prev;
        const updated = [q, ...prev];
        return updated.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
      });
    });

    // Listen for question updates
    socket.on('question_updated', q => {
      setQuestions(prev => {
        const updated = prev.map(item => item._id === q._id ? q : item);
        return updated.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
      });
    });

    // Listen for question deletions
    socket.on('question_deleted', ({ id }) => {
      setQuestions(prev => prev.filter(item => item._id !== id));
    });

    // Listen for upvotes via socket
    socket.on('question_upvoted', ({ questionId, upvotes }) => {
      setQuestions(prev => {
        const updated = prev.map(q =>
          q._id === questionId ? { ...q, upvotes } : q
        );
        return updated.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
      });
    });

    return () => {
      socket.off('question_submitted');
      socket.off('question_updated');
      socket.off('question_deleted');
      socket.off('question_upvoted');
    };
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');

    const text = questionText.trim();
    // Client-side validation
    if (!text || text.length < 5) {
      setError('Please enter at least 5 characters');
      return;
    }

    setSubmitting(true);

    try {
      if (editingId) {
        // Update existing question (manager/admin only)
        const res = await API.put(`/qna/${editingId}`, { text });
        setQuestions(prev => {
          const updated = prev.map(q => q._id === editingId ? res.data : q);
          return updated.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
        });
        toast.success('Question updated!');
        setEditingId(null);
      } else {
        // Create new question - Optimistic UI
        const optimistic = {
          _id: 'temp-' + Date.now(),
          text,
          upvotes: 0,
          createdAt: new Date().toISOString(),
          pending: true
        };

        setQuestions(prev => {
          const updated = [optimistic, ...prev];
          return updated.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
        });

        const res = await API.post('/qna', {
          text,
          companyId: user.companyId
        });

        // Replace optimistic item with server response
        setQuestions(prev => {
          const updated = prev.map(q => q._id === optimistic._id ? res.data : q);
          return updated.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
        });
        toast.success('Question submitted!');
      }

      setQuestionText('');
    } catch (error) {
      console.error('Error submitting question:', error);
      if (!editingId) {
        // Rollback optimistic UI
        setQuestions(prev => prev.filter(q => !q.pending || q._id !== 'temp-' + Date.now()));
      }
      toast.error(error.response?.data?.error || 'Failed to save question');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (question) => {
    if (user?.role !== 'manager' && user?.role !== 'admin') {
      toast.error('Only managers and admins can edit questions');
      return;
    }
    setEditingId(question._id);
    setQuestionText(question.text);
  };

  const handleDelete = async (id) => {
    if (user?.role !== 'manager' && user?.role !== 'admin') {
      toast.error('Only managers and admins can delete questions');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this question?')) return;

    try {
      await API.delete(`/qna/${id}`);
      setQuestions(prev => prev.filter(q => q._id !== id));
      toast.success('Question deleted successfully');
    } catch (error) {
      console.error('Error deleting question:', error);
      toast.error(error.response?.data?.error || 'Failed to delete question');
    }
  };

  const upvote = async (id) => {
    // Prevent double upvotes
    if (upvoted.has(id)) {
      toast.info('You have already upvoted this question');
      return;
    }

    // Optimistic update: increment UI immediately
    setUpvoted(prev => new Set(prev).add(id));
    setQuestions(prev => {
      const updated = prev.map(q =>
        q._id === id ? { ...q, upvotes: (q.upvotes || 0) + 1 } : q
      );
      return updated.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
    });

    try {
      await API.post(`/qna/${id}/upvote`);
      toast.success('Upvoted!');
    } catch (error) {
      console.error('Error upvoting:', error);
      // Rollback on error
      setUpvoted(prev => {
        const newSet = new Set(prev);
        newSet.delete(id);
        return newSet;
      });
      setQuestions(prev => {
        const updated = prev.map(q =>
          q._id === id ? { ...q, upvotes: Math.max(0, (q.upvotes || 0) - 1) } : q
        );
        return updated.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
      });
      toast.error('Failed to upvote');
    }
  };

  const canEditOrDelete = () => {
    return user?.role === 'manager' || user?.role === 'admin';
  };

  return (
    <Card title="Q&A (Anonymous)">
      <form onSubmit={submit} className="form-grid">
        <textarea
          placeholder={editingId ? "Edit question..." : "Ask a question anonymously..."}
          className="input"
          value={questionText}
          onChange={e => {
            setQuestionText(e.target.value);
            setError('');
          }}
          rows={3}
          disabled={submitting}
          required
          minLength={5}
        />
        {error && <div style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</div>}
        <div className="form-actions">
          <button
            className="btn primary"
            type="submit"
            disabled={submitting || !questionText.trim() || questionText.trim().length < 5}
          >
            {submitting ? (editingId ? 'Updating...' : 'Submitting...') : (editingId ? 'Update Question' : 'Submit Question')}
          </button>
          {editingId && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setEditingId(null);
                setQuestionText('');
                setError('');
              }}
              disabled={submitting}
            >
              Cancel Edit
            </button>
          )}
          {!editingId && (
            <button 
              type="button" 
              className="btn ghost" 
              onClick={() => {
                setQuestionText('');
                setError('');
              }}
              disabled={submitting}
            >
              Clear
            </button>
          )}
        </div>
      </form>

      <div className="feed-list">
        {questions.length === 0 && <div className="hint">No questions yet. Be the first to ask!</div>}
        {questions.map(q => (
          <div 
            key={q._id} 
            className={`feed-item ${q.pending ? 'pending' : ''}`}
            style={{ justifyContent: 'space-between' }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 6 }}>
                <div style={{ fontWeight: 700, color: 'var(--text-muted)', fontSize: 12 }}>
                  Anonymous
                </div>
                {canEditOrDelete() && (
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      className="btn ghost"
                      onClick={() => handleEdit(q)}
                      style={{ padding: '4px 8px', fontSize: '12px' }}
                      title="Edit"
                    >
                      ✏️
                    </button>
                    <button
                      className="btn ghost"
                      onClick={() => handleDelete(q._id)}
                      style={{ padding: '4px 8px', fontSize: '12px', color: 'var(--danger)' }}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </div>
                )}
              </div>
              <div style={{ marginTop: 6, color: 'var(--text-main)' }}>{q.text}</div>
              <div className="time" style={{ marginTop: 8 }}>
                {q.upvotes || 0} upvotes • {new Date(q.createdAt).toLocaleString()}
              </div>
              {q.tags?.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  {q.tags.map(t => (
                    <span key={t} className="tag">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <button
                className="btn"
                onClick={() => upvote(q._id)}
                disabled={upvoted.has(q._id)}
                style={{
                  background: upvoted.has(q._id)
                    ? 'rgba(255,255,255,0.1)'
                    : 'linear-gradient(90deg, var(--accent-2), var(--accent-3))',
                  color: upvoted.has(q._id) ? 'var(--text-muted)' : '#021022',
                  minWidth: '40px',
                  padding: '8px'
                }}
                aria-label="Upvote question"
              >
                ▲
              </button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
