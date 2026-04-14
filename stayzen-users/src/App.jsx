import React, { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation, NavLink } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import { auth, db, analytics } from './firebase';
import { doc, setDoc, increment, collection } from "firebase/firestore";
import { logEvent } from "firebase/analytics";
import { updateUserPresence } from './services/dataService';
import { Menu, Bell, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import './App.css';
import logoImg from './assets/logo.jpg';

// Lazy Loaded Components
const Dashboard = lazy(() => import('./components/Dashboard'));
const Explore = lazy(() => import('./components/Explore'));
const Profile = lazy(() => import('./components/Profile'));
const Settings = lazy(() => import('./components/Settings'));
const Auth = lazy(() => import('./components/Auth'));
const Bookings = lazy(() => import('./components/Bookings'));
const Favorites = lazy(() => import('./components/Favorites'));
const HelpCenter = lazy(() => import('./components/HelpCenter'));
const Payments = lazy(() => import('./components/Payments'));
const Notifications = lazy(() => import('./components/Notifications'));
const About = lazy(() => import('./components/About'));
const RoommateMatching = lazy(() => import('./components/RoommateMatching'));
const Chats = lazy(() => import('./components/Chats'));
const PropertyDetails = lazy(() => import('./components/PropertyDetails'));
const Blogs = lazy(() => import('./components/Blogs'));
const BlogDetails = lazy(() => import('./components/BlogDetails'));
const ContactUs = lazy(() => import('./components/ContactUs'));
const TermsConditions = lazy(() => import('./components/TermsConditions'));
const PrivacyPolicy = lazy(() => import('./components/PrivacyPolicy'));
import Footer from './components/shared/Footer';
import ReviewSlider from './components/shared/ReviewSlider';

const LoadingFallback = () => (
  <div className="intel-loading-screen">
    <motion.div
      className="intel-loader"
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
    />
  </div>
);

const AppContent = ({ user, handleLogout }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const location = useLocation();
  const isAuthPage = location.pathname === '/auth';
  const isPropertyPage = location.pathname.startsWith('/property/');
  const isChatPage = ['/chats', '/messages'].includes(location.pathname);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const navItems = [
    { label: 'Explore', path: '/', icon: Search },
    { label: 'Dashboard', path: '/dashboard', icon: Menu },
    { label: 'My Stays', path: '/bookings', icon: Bell },
    { label: 'Favorites', path: '/favorites', icon: Search },
    { label: 'Chats', path: '/chats', icon: Search },
  ];

  return (
    <div className={`app-container ${!user ? 'guest-mode' : ''}`}>
      {!isAuthPage && (
        <header className="glass-nav fixed-header">
          <div className="nav-content-wrapper">
            {/* Left: Mobile Menu Trigger & Logo */}
            <div className="header-left">
              <button
                className="mobile-menu-trigger"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              >
                <Menu size={24} />
              </button>
              
              <Link to="/" className="brand-logotype">
                <img src={logoImg} className="header-logo-img" alt="StayZen" />
                <span className="logo-text">Stay<span>Zen</span></span>
              </Link>
            </div>

            {/* Center: Desktop Navigation */}
            <nav className="main-nav-links">
              <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>Explore</NavLink>
              <NavLink to="/blogs" className={({ isActive }) => isActive ? 'active' : ''}>Blogs</NavLink>
              {user ? (
                <>
                  <NavLink to="/dashboard" className={({ isActive }) => isActive ? 'active' : ''}>Dashboard</NavLink>
                  <NavLink to="/bookings" className={({ isActive }) => isActive ? 'active' : ''}>Bookings</NavLink>
                  <NavLink to="/payments" className={({ isActive }) => isActive ? 'active' : ''}>Payments</NavLink>
                  <NavLink to="/favorites" className={({ isActive }) => isActive ? 'active' : ''}>Favorites</NavLink>
                  <NavLink to="/messages" className={({ isActive }) => isActive ? 'active' : ''}>Messages</NavLink>
                  <NavLink to="/roommates" className={({ isActive }) => isActive ? 'active' : ''}>Roommates</NavLink>
                  <NavLink to="/help" className={({ isActive }) => isActive ? 'active' : ''}>Help Center</NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/about" className={({ isActive }) => isActive ? 'active' : ''}>About</NavLink>
                  <NavLink to="/help" className={({ isActive }) => isActive ? 'active' : ''}>Help</NavLink>
                </>
              )}
            </nav>

            {/* Right: Actions Section */}
            <div className="nav-actions">
              <a
                href="https://vendors.stayzen.in/"
                className="enroll-property-btn"
                target="_blank"
                rel="noopener noreferrer"
              >
                Enroll Property
              </a>
              
              {user ? (
                <div className="header-user-actions">
                  <Link to="/notifications" className="action-circle notification-bell">
                    <Bell size={18} />
                    <span className="dot-badge"></span>
                  </Link>
                  
                  <div className="user-dropdown-trigger">
                    <div className="avatar-wrapper">
                      <img 
                        src={user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`} 
                        alt={user.displayName || 'User'} 
                        onError={(e) => { e.target.src = `https://api.dicebear.com/7.x/initials/svg?seed=${user.email}`; }}
                      />
                    </div>
                    <div className="dropdown-menu glass-card">
                      <div className="dropdown-header">
                        <strong>{user.displayName || 'Guest User'}</strong>
                        <span>Verified Account</span>
                      </div>
                      <div className="dropdown-nav">
                        <Link to="/profile">My Profile</Link>
                        <Link to="/favorites">Favorites</Link>
                        <Link to="/payments">Payments</Link>
                        <Link to="/help">Help Center</Link>
                        <Link to="/settings">Settings</Link>
                      </div>
                      <div className="dropdown-divider"></div>
                      <button onClick={handleLogout} className="logout-btn">Sign Out</button>
                    </div>
                  </div>
                </div>
              ) : (
                <Link to="/auth" className="enroll-property-btn">Sign In</Link>
              )}
            </div>
          </div>
        </header>
      )}

      <main className="main-viewport" style={{ paddingTop: isAuthPage ? 0 : '64px' }}>
        <AnimatePresence mode="wait">
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route path="/" element={<Explore />} />
              <Route path="/auth" element={user ? <Navigate to={location.state?.from || "/"} replace /> : <Auth />} />
              <Route path="/dashboard" element={user ? <Dashboard /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/profile" element={user ? <Profile user={user} /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/settings" element={user ? <Settings /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/bookings" element={user ? <Bookings /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/payments" element={user ? <Payments /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/notifications" element={user ? <Notifications /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/favorites" element={user ? <Favorites /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/roommates" element={user ? <RoommateMatching /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/chats" element={user ? <Chats /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/messages" element={user ? <Chats /> : <Navigate to="/auth" state={{ from: location.pathname }} replace />} />
              <Route path="/help" element={<HelpCenter />} />
              <Route path="/property/:id" element={<PropertyDetails />} />
              <Route path="/property/:slug/:id" element={<PropertyDetails />} />
              <Route path="/view-property/:id" element={<PropertyDetails />} />
              <Route path="/view-property/:slug/:id" element={<PropertyDetails />} />
              <Route path="/about" element={<About />} />
              <Route path="/blogs" element={<Blogs />} />
              <Route path="/blog/:slug" element={<BlogDetails />} />
              <Route path="/contact" element={<ContactUs />} />
              <Route path="/terms" element={<TermsConditions />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
            </Routes>
          </Suspense>
        </AnimatePresence>
        {/* ReviewSlider removed as per user request */}

        {!isAuthPage &&
          !['/notifications', '/chats', '/messages'].includes(location.pathname) &&
          !(isPropertyPage && isMobile) && (
          <Footer />
        )}
        {/* Mobile Sidebar Overlay */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <>
              <motion.div
                className="mobile-sidebar-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                onClick={() => setIsMobileMenuOpen(false)}
              />
              <motion.div
                className="mobile-sidebar"
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'tween', duration: 0.2, ease: 'easeOut' }}
              >
                <div className="sidebar-header">
                  <div className="logo-wrapper">
                    <img src={logoImg} className="logo-img" alt="StayZen" />
                  </div>
                  <span className="logo-text">Stay<span>Zen</span></span>
                </div>
                <nav className="sidebar-nav">
                  <NavLink to="/" onClick={() => setIsMobileMenuOpen(false)}>Explore</NavLink>
                  <NavLink to="/blogs" onClick={() => setIsMobileMenuOpen(false)}>Blogs</NavLink>
                  {user ? (
                    <>
                      <NavLink to="/dashboard" onClick={() => setIsMobileMenuOpen(false)}>Dashboard</NavLink>
                      <NavLink to="/bookings" onClick={() => setIsMobileMenuOpen(false)}>Bookings</NavLink>
                      <NavLink to="/payments" onClick={() => setIsMobileMenuOpen(false)}>Payments</NavLink>
                      <NavLink to="/favorites" onClick={() => setIsMobileMenuOpen(false)}>Favorites</NavLink>
                      <NavLink to="/chats" onClick={() => setIsMobileMenuOpen(false)}>Messages</NavLink>
                      <NavLink to="/roommates" onClick={() => setIsMobileMenuOpen(false)}>Roommate Matching</NavLink>
                      <NavLink to="/profile" onClick={() => setIsMobileMenuOpen(false)}>My Profile</NavLink>
                      <NavLink to="/settings" onClick={() => setIsMobileMenuOpen(false)}>Settings</NavLink>
                    </>
                  ) : (
                    <NavLink to="/auth" onClick={() => setIsMobileMenuOpen(false)}>Sign In / Register</NavLink>
                  )}
                  <NavLink to="/help" onClick={() => setIsMobileMenuOpen(false)}>Help Center</NavLink>
                  <NavLink to="/about" onClick={() => setIsMobileMenuOpen(false)}>About Us</NavLink>
                  <a
                    href="https://vendors.stayzen.in/"
                    className="mobile-enroll-link"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Enroll Your Property
                  </a>
                </nav>
                {user && (
                  <div className="sidebar-footer">
                    <button onClick={handleLogout} className="sidebar-logout">Sign Out</button>
                  </div>
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Navigation Bar Removed */}
    </div>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 📊 ENHANCED VISIT TRACKING
    const trackVisit = async () => {
      const hasTracked = sessionStorage.getItem('u_tracked');
      if (hasTracked) return;
      
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const source = urlParams.get('utm_source') || 'organic';
        const medium = urlParams.get('utm_medium') || 'direct';
        const campaign = urlParams.get('utm_campaign') || 'none';

        const today = new Date().toISOString().split('T')[0];
        const shardId = Math.floor(Math.random() * 10).toString();
        const shardRef = doc(db, "analytics", "visits", "daily", today, "shards", shardId);
        
        const isMeta = source === 'meta' || source === 'facebook' || source === 'instagram' || urlParams.has('fbclid');
        
        // Log to Sharded Visit Counter for Real-time Dashboard
        await setDoc(shardRef, { 
          users: increment(1), 
          metaTraffic: isMeta ? increment(1) : increment(0),
          googleTraffic: source === 'google' ? increment(1) : increment(0),
          lastUpdated: new Date().toISOString() 
        }, { merge: true });

        // Update Global Marketing Stats for long-term tracking
        const globalMarketingRef = doc(db, "analytics", "marketing_stats");
        if (isMeta) {
          await setDoc(globalMarketingRef, { 
            totalMetaViews: increment(1),
            lastUpdated: new Date().toISOString()
          }, { merge: true });
        }

        // Save source to session for conversion tracking later (leads)
        if (isMeta) sessionStorage.setItem('ad_source', 'meta');
        if (source === 'google') sessionStorage.setItem('ad_source', 'google');

        // Log to Searchable Visitors Log (for source attribution)
        const sessionRef = doc(collection(db, "analytics", "visits", "sessions"), `${Date.now()}_${shardId}`);
        await setDoc(sessionRef, {
          timestamp: new Date().toISOString(),
          source,
          medium,
          campaign,
          path: window.location.pathname,
          userAgent: navigator.userAgent
        });

        sessionStorage.setItem('u_tracked', 'true');
        
        // Also log to Firebase Analytics if initialized
        if (analytics) {
          logEvent(analytics, 'page_view_custom', {
            source,
            medium,
            campaign,
            path: window.location.pathname
          });
        }
      } catch (err) { console.error("Tracking Error:", err); }
    };
    trackVisit();

    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        updateUserPresence(u.uid, true);
      }
    });

    // Handle presence on close
    const handleVisibilityChange = () => {
      if (auth.currentUser) {
        updateUserPresence(auth.currentUser.uid, document.visibilityState === 'visible');
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', () => {
      if (auth.currentUser) {
        updateUserPresence(auth.currentUser.uid, false);
      }
    });

    return () => {
      unsubscribe();
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      if (auth.currentUser) {
        updateUserPresence(auth.currentUser.uid, false);
      }
    };
  }, []);

  const handleLogout = () => auth.signOut();

  if (loading) return <LoadingFallback />;

  return (
    <Router>
      <AppContent user={user} handleLogout={handleLogout} />
    </Router>
  );
}

export default App;
