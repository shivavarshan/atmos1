import React, { useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../store/authContext';
import socket from '../sockets/socket';
import Header from '../components/Header';
import KudosFeed from '../components/KudosFeed';
import PulseButton from '../components/PulseButton';
import QnA from '../components/QnA';
import { toast } from 'react-toastify';

export default function Dashboard() {
  const { user, joinRooms } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    // Connect socket
    if (!socket.connected) {
      socket.connect();
    }

    // Join rooms using authContext helper
    joinRooms();

    // Listen for scheduled pulse requests
    socket.on('pulse_request_start', (data) => {
      toast.info(data.title || 'Pulse check requested', {
        autoClose: 5000
      });
    });

    return () => {
      // Cleanup: leave rooms and disconnect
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
      socket.off('pulse_request_start');
    };
  }, [user, navigate, joinRooms]);

  if (!user) {
    return <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>;
  }

  return (
    <>
      <Header />
      <div className="container">
        <div className="dashboard-layout">
        {/* LEFT SIDE - Main content */}
        <div className="left-column">
          {/* Pulse Section */}
          <div className="pulse-wrapper">
            <PulseButton />
          </div>
        </div>

        {/* RIGHT SIDE - Sidebar */}
        <div className="right-column">
          {/* KUDOS FEED */}
          <KudosFeed />

          {/* Q&A */}
          <QnA />
        </div>
      </div>
      </div>
    </>
  );
}
