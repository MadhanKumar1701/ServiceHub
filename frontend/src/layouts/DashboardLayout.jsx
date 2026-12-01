import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkerLanguage } from '../context/WorkerLanguageContext.jsx';
import { initials } from '../utils/format.js';

const NAVIGATION = {
  CUSTOMER: [
    { to: '/customer', label: 'Overview', icon: 'bi-grid-1x2', end: true },
    { to: '/customer/requests/new', label: 'New request', icon: 'bi-plus-square' },
    { to: '/customer/requests', label: 'My requests', icon: 'bi-file-earmark-text' },
    { to: '/customer/bookings', label: 'Bookings', icon: 'bi-calendar2-check' },
    { to: '/customer/reviews', label: 'Reviews', icon: 'bi-star' },
    { to: '/customer/notifications', label: 'Notifications', icon: 'bi-bell', bell: true },
    { to: '/customer/profile', label: 'Profile', icon: 'bi-person' },
    { to: '/customer/settings', label: 'Settings', icon: 'bi-gear' },
  ],
  WORKER: [
    { to: '/worker', labelKey: 'nav.overview', icon: 'bi-grid-1x2', end: true },
    { to: '/worker/requests', labelKey: 'nav.requests', icon: 'bi-inbox' },
    { to: '/worker/quotations', labelKey: 'nav.quotations', icon: 'bi-receipt' },
    { to: '/worker/jobs', labelKey: 'nav.jobs', icon: 'bi-briefcase' },
    { to: '/worker/earnings', labelKey: 'nav.earnings', icon: 'bi-cash-coin' },
    { to: '/worker/reviews', labelKey: 'nav.reviews', icon: 'bi-star' },
    { to: '/worker/availability', labelKey: 'nav.availability', icon: 'bi-calendar-week' },
    { to: '/worker/profile', labelKey: 'nav.profile', icon: 'bi-person' },
    { to: '/worker/notifications', labelKey: 'nav.notifications', icon: 'bi-bell', bell: true },
    { to: '/worker/settings', labelKey: 'nav.settings', icon: 'bi-gear' },
  ],
  ADMIN: [
    { to: '/admin', label: 'Overview', icon: 'bi-grid-1x2', end: true },
    { to: '/admin/customers', label: 'Customers', icon: 'bi-people' },
    { to: '/admin/workers', label: 'Workers', icon: 'bi-person-badge' },
    { to: '/admin/categories', label: 'Categories', icon: 'bi-tags' },
    { to: '/admin/requests', label: 'Requests', icon: 'bi-file-earmark-text' },
    { to: '/admin/bookings', label: 'Bookings', icon: 'bi-calendar2-check' },
    { to: '/admin/reviews', label: 'Reviews', icon: 'bi-star' },
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { language, setLanguage, t } = useWorkerLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const isWorker = user?.role === 'WORKER';

  const navItems = (NAVIGATION[user?.role] || []).map((item) => (
    item.labelKey ? { ...item, label: t(item.labelKey) } : item
  ));
  const notificationPath = user?.role === 'WORKER' ? '/worker/notifications' : '/customer/notifications';

  useEffect(() => {
    document.documentElement.lang = isWorker ? language : 'en';
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [isWorker, language]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    const loadUnread = async () => {
      try {
        const { data } = await api.get('/notifications/unread-count');
        if (active) setUnread(data.count || 0);
      } catch {
        /* signed-out or transient error - leave the badge unchanged */
      }
    };
    loadUnread();
    const interval = window.setInterval(loadUnread, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // "New request" lives under /customer/requests, so a plain prefix match would
  // light up "My requests" as well. The list matches only the list and detail pages.
  const isItemActive = (item) => {
    if (item.to === '/customer/requests') {
      return /^\/customer\/requests(\/\d+)?\/?$/.test(location.pathname);
    }
    return item.end ? location.pathname === item.to : location.pathname.startsWith(item.to);
  };

  const activeLabel =
    navItems.find(isItemActive)?.label || (isWorker ? t('nav.dashboard') : 'Dashboard');

  return (
    <div className="dash-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-head">
          <NavLink to="/" className="brand brand-light">
            <span className="brand-mark">S</span>
            <span className="brand-text">
              Service<span>Hub</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            ×
          </button>
        </div>

        <div className="sidebar-user">
          <span className="avatar">{initials(user?.fullName)}</span>
          <div>
            <strong>{user?.fullName}</strong>
            <small>{user?.role === 'CUSTOMER' ? 'Customer' : user?.role === 'WORKER' ? t('nav.workerRole') : 'Administrator'}</small>
          </div>
        </div>

        <nav className="side-nav" aria-label="Dashboard">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              aria-current={isItemActive(item) ? 'page' : undefined}
              className={() => `side-link ${isItemActive(item) ? 'active' : ''}`}
            >
              <i className={`bi ${item.icon}`} aria-hidden="true" />
              <span>{item.label}</span>
              {item.bell && unread > 0 ? <span className="side-count">{unread}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="side-foot">
          <button type="button" className="btn btn-outline-light btn-block" onClick={handleLogout}>
            <i className="bi bi-box-arrow-right" /> {isWorker ? t('nav.logout') : 'Log out'}
          </button>
        </div>
      </aside>

      {sidebarOpen ? (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close menu overlay"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <div className="dash-body">
        <header className="topbar">
          <button
            type="button"
            className="icon-button topbar-menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <i className="bi bi-list" />
          </button>
          <span className="topbar-title">{activeLabel}</span>
          <div className="topbar-actions">
            {isWorker ? (
              <button
                type="button"
                className="lang-toggle"
                onClick={() => setLanguage(language === 'ta' ? 'en' : 'ta')}
                aria-label={language === 'ta' ? t('lang.switchToEnglish') : t('lang.switchToTamil')}
                title={language === 'ta' ? t('lang.switchToEnglish') : t('lang.switchToTamil')}
              >
                <i className="bi bi-translate" aria-hidden="true" />
                <span>{language === 'ta' ? t('lang.english') : t('lang.tamil')}</span>
              </button>
            ) : null}
            {user?.role !== 'ADMIN' ? (
              <NavLink to={notificationPath} className="icon-button" aria-label="Notifications">
                <i className="bi bi-bell" />
                {unread > 0 ? <span className="bell-dot">{unread > 9 ? '9+' : unread}</span> : null}
              </NavLink>
            ) : null}
            <NavLink to="/" className="icon-button" aria-label="Public site">
              <i className="bi bi-house" />
            </NavLink>
          </div>
        </header>

        <main className="dash-main">
          <Outlet context={{ unread, setUnread }} />
        </main>
      </div>
    </div>
  );
}
