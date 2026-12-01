import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function NotFound() {
  const { isAuthenticated, dashboardPath } = useAuth();
  return (
    <div className="page">
      <Navbar />
      <div className="shell" style={{ padding: '100px 24px', textAlign: 'center' }}>
        <span className="eyebrow">404</span>
        <h1 className="section-title">This page is not on the map</h1>
        <p className="section-sub" style={{ marginBottom: 24 }}>
          The link may be outdated, or the page may belong to another account.
        </p>
        <div className="flex" style={{ justifyContent: 'center' }}>
          <Link to="/" className="btn btn-primary">Back to home</Link>
          {isAuthenticated ? (
            <Link to={dashboardPath()} className="btn btn-outline">Go to dashboard</Link>
          ) : (
            <Link to="/login" className="btn btn-outline">Log in</Link>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
