import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../utils/format.js';

export default function Navbar() {
  const { isAuthenticated, user, logout, dashboardPath } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setOpen(false);

  const handleLogout = () => {
    logout();
    close();
    navigate('/');
  };

  return (
    <header className="public-nav">
      <div className="shell nav-inner">
        <Link to="/" className="brand" onClick={close}>
          <span className="brand-mark">S</span>
          <span className="brand-text">
            Service<span>Hub</span>
          </span>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          onClick={() => setOpen((value) => !value)}
          aria-label="Toggle navigation"
          aria-expanded={open}
        >
          <i className={`bi ${open ? 'bi-x-lg' : 'bi-list'}`} />
        </button>

        <nav className={`nav-links ${open ? 'open' : ''}`} aria-label="Main navigation">
          <Link to="/#categories" onClick={close}>Services</Link>
          <Link to="/#how-it-works" onClick={close}>How it works</Link>
          <Link to="/#workers" onClick={close}>Professionals</Link>
          <Link to="/signup/worker" onClick={close}>For workers</Link>

          <div className="nav-actions">
            {isAuthenticated ? (
              <>
                <Link to={dashboardPath()} className="btn btn-primary btn-sm" onClick={close}>
                  Dashboard
                </Link>
                <span className="nav-user" title={user?.email}>
                  <span className="avatar avatar-sm">{initials(user?.fullName)}</span>
                  <span className="nav-user-name">{user?.firstName}</span>
                </span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm" onClick={close}>Log in</Link>
                <Link to="/signup/customer" className="btn btn-primary btn-sm" onClick={close}>
                  Get started
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
