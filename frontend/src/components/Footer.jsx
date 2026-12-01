import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="shell">
        <div className="footer-grid">
          <div>
            <Link to="/" className="brand brand-light">
              <span className="brand-mark">S</span>
              <span className="brand-text">
                Service<span>Hub</span>
              </span>
            </Link>
            <p className="footer-copy">
              A local workforce discovery and quotation marketplace. Post what you need,
              compare real quotes, and book the professional you choose.
            </p>
          </div>

          <div>
            <h4>Customers</h4>
            <Link to="/signup/customer">Create an account</Link>
            <Link to="/#how-it-works">How it works</Link>
            <Link to="/#faq">FAQ</Link>
          </div>

          <div>
            <h4>Professionals</h4>
            <Link to="/signup/worker">Join as a worker</Link>
            <Link to="/login">Worker login</Link>
            <Link to="/#workers">Meet the professionals</Link>
          </div>

          <div>
            <h4>Platform</h4>
            <Link to="/#categories">Service categories</Link>
            <a href="/swagger-ui.html" target="_blank" rel="noreferrer">API documentation</a>
            <span className="footer-muted">Built with Spring Boot &amp; React</span>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} ServiceHub. Final-year engineering project.</span>
          <span>Villages, towns and cities — local work, made visible.</span>
        </div>
      </div>
    </footer>
  );
}
