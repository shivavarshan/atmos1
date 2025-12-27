import React, { useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../store/authContext';
import socket from '../sockets/socket';
import Header from '../components/Header';
import PulseChart from '../components/PulseChart';
import KudosFeed from '../components/KudosFeed';
import QnA from '../components/QnA';
import SchedulesPanel from '../components/SchedulesPanel';
import PulseHistory from '../components/PulseHistory';
import { showToast } from '../components/ToastManager';

export default function ManagerDashboard() {
  const { user, joinRooms } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (user.role !== 'manager' && user.role !== 'admin') {
      navigate('/dashboard');
      return;
    }

    // Connect socket
    if (!socket.connected) {
      socket.connect();
    }

    // Join rooms using authContext helper
    joinRooms();

    // Listen for pulse alerts
    socket.on('pulse_alert', (data) => {
      showToast(data.message, 'warning', { autoClose: 10000 });
    });

    return () => {
      // Cleanup
      if (user) {
        const companyRoom = `company-${user.companyId}`;
        const allHandsRoom = `all-hands-${user.companyId}`;
        const teamRoom = user.team ? `team-${user.team}` : null;

        socket.emit('leave_room', { room: companyRoom });
        socket.emit('leave_room', { room: allHandsRoom });
        if (teamRoom) {
          socket.emit('leave_room', { room: teamRoom });
        }
      }
      socket.off('pulse_alert');
    };
  }, [user, navigate, joinRooms]);

  if (!user) {
    return <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>;
  }

  return (
    <>
      <Header />
      <div className="dashboard-layout">
        {/* LEFT SIDE - Manager content */}
        <div className="left-column">
          <PulseChart />
          <PulseHistory />
          <SchedulesPanel />
        </div>

        {/* RIGHT SIDE - Sidebar */}
        <div className="right-column">
          <KudosFeed />
          <QnA />
        </div>
      </div>
    </>
  );
}
