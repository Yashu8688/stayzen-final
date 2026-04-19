import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Login from './pages/Login/Login';
import DashboardLayout from './components/layout/DashboardLayout';
import Dashboard from './pages/Dashboard/Dashboard';
import Properties from './pages/Properties/Properties';
import Bookings from './pages/Bookings/Bookings';
import Promotions from './pages/Promotions/Promotions';

import Alerts from './pages/Alerts/Alerts';
import Settings from './pages/Settings/Settings';
import Feedback from './pages/Feedback/Feedback';
import HelpCenter from './pages/HelpCenter/HelpCenter';
import Users from './pages/Users/Users';
import Blogs from './pages/Blogs/Blogs';
import RoommateMatching from './pages/RoommateMatching/RoommateMatching';
import SiteSettings from './pages/SiteSettings/SiteSettings';
import BankApprovals from './pages/BankApprovals/BankApprovals';
import './App.css';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const adminLoggedIn = localStorage.getItem('adminLoggedIn');
    if (adminLoggedIn === 'true') {
      setIsLoggedIn(true);
    }
    setLoading(false);
  }, []);

  const handleLogin = () => {
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('adminLoggedIn');
    setIsLoggedIn(false);
  };

  if (loading) return null;

  return (
    <Routes>
      <Route path="/" element={!isLoggedIn ? <Login onLogin={handleLogin} /> : <Navigate to="/dashboard" replace />} />
      
      <Route element={isLoggedIn ? <DashboardLayout onLogout={handleLogout} /> : <NavigateWithState to="/" />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/properties" element={<Properties />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/promotions" element={<Promotions />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/feedback" element={<Feedback />} />
        <Route path="/help-center" element={<HelpCenter />} />
        <Route path="/users" element={<Users />} />
        <Route path="/roommate-matching" element={<RoommateMatching />} />
        <Route path="/blogs" element={<Blogs />} />
        <Route path="/site-settings" element={<SiteSettings />} />
        <Route path="/bank-approvals" element={<BankApprovals />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

// Helper component to preserve location state during redirect to login
function NavigateWithState({ to }) {
  const location = useLocation();
  return <Navigate to={to} state={{ from: location.pathname }} replace />;
}


export default App;
