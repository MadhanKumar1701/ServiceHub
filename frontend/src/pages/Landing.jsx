import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import RatingStars from '../components/RatingStars.jsx';
import EmptyState from '../components/EmptyState.jsx';
import api, { apiMessage, assetUrl } from '../services/api.js';
import { formatCurrency, initials } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';

const FAQS = [
  {
    q: 'How is ServiceHub different from a normal booking app?',
    a: 'You describe the job once. Matching local professionals send their own quotations, and you compare price, experience, availability and notes before choosing. No fixed price list is forced on you.',
  },
  {
    q: 'How are workers matched to my request?',
    a: 'The backend matches on three rules: the worker must have the same service category, must be active and available, and must have a registered service area in your city (or the same PIN code). Matching workers alone receive your request.',
  },
  {
    q: 'Can I choose exactly who receives my request?',
    a: 'Yes. Send it to every matching worker, or hand-pick up to five of them. The backend re-validates every selected worker before distributing the request.',
  },
  {
    q: 'What happens after I accept a quotation?',
    a: 'The worker receives a confirmation request. Once they confirm, the booking moves to Confirmed, then In Progress after they start, and Completed when the work is done. Only then can you leave a review.',
  },
  {
    q: 'Is this a real payment platform?',
    a: 'No. ServiceHub handles discovery, quotations and booking status. Payments happen directly between the customer and the worker, outside the platform.',
  },
  {
    q: 'How can I join as a professional?',
    a: 'Register with your occupation, rates, working hours and the cities, areas or PIN codes you serve. Your profile is then visible to customers looking for your category in those locations.',
  },
];

const TESTIMONIALS = [
  {
    name: 'A sample customer',
    role: 'Deep cleaning in Hosur',
    text: 'I posted the job at breakfast and had three quotes before lunch. Comparing the notes was the useful part — one quote included supplies.',
  },
  {
    name: 'A sample professional',
    role: 'Independent electrician',
    text: 'I only get requests for my own trade and my own service area, so I am not wasting time quoting for work across the city.',
  },
  {
    name: 'A sample customer',
    role: 'AC repair in Chennai',
    text: 'Seeing the full timeline — awaiting confirmation, confirmed, in progress — made it clear what was happening at every step.',
  },
];

function WorkerCard({ worker }) {
  return (
    <article className="worker-card">
      <div className="worker-top">
        <span className="avatar avatar-lg">
          {worker.profilePhotoUrl ? (
            <img src={assetUrl(worker.profilePhotoUrl)} alt="" />
          ) : (
            initials(worker.fullName)
          )}
        </span>
        <div>
          <div className="worker-name">{worker.fullName}</div>
          <div className="worker-role">{worker.occupation} · {worker.categoryName}</div>
          <div className="worker-city">
            <i className="bi bi-geo-alt" /> {worker.city || 'Location not set'}
          </div>
        </div>
      </div>
      <p className="worker-bio">{worker.skills || 'Local professional ready for your request.'}</p>
      <RatingStars value={worker.averageRating} count={worker.totalReviews} />
      <div className="worker-foot">
        <span className="worker-price">
          {worker.hourlyRate ? `${formatCurrency(worker.hourlyRate)}` : 'Rate on request'}
          {worker.hourlyRate ? <small> / hour</small> : null}
        </span>
        <Link to={`/workers/${worker.workerProfileId}`} className="btn btn-outline btn-sm">
          View profile
        </Link>
      </div>
    </article>
  );
}

export default function Landing() {
  const { isAuthenticated, dashboardPath, user } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [results, setResults] = useState(null);
  const [categoryId, setCategoryId] = useState('');
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/categories'), api.get('/workers')])
      .then(([categoryResponse, workerResponse]) => {
        if (!active) return;
        setCategories(categoryResponse.data);
        setWorkers(workerResponse.data);
      })
      .catch((err) => active && setError(apiMessage(err, 'Could not load marketplace data.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = async (event) => {
    event.preventDefault();
    setSearching(true);
    setError('');
    const selected = categories.find((category) => String(category.id) === String(categoryId));
    try {
      const { data } = await api.get('/workers/search', { params: { q: selected?.name || '' } });
      const trimmed = city.trim().toLowerCase();
      const filtered = trimmed
        ? data.filter((worker) => (worker.city || '').toLowerCase().includes(trimmed))
        : data;
      setResults(filtered);
      window.setTimeout(() => {
        document.getElementById('workers')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } catch (err) {
      setError(apiMessage(err, 'Search failed. Please try again.'));
    } finally {
      setSearching(false);
    }
  };

  const startRequest = () => {
    if (!isAuthenticated) {
      navigate('/signup/customer');
    } else if (user.role === 'CUSTOMER') {
      navigate('/customer/requests/new');
    } else {
      navigate(dashboardPath());
    }
  };

  const shownWorkers = results ?? workers;

  return (
    <div className="page">
      <Navbar />

      <section className="hero">
        <div className="shell hero-grid">
          <div>
            <span className="eyebrow">Local workforce, fairly priced</span>
            <h1 className="hero-title">
              The right local pro.<br />
              <em>Quoted</em> for your job.
            </h1>
            <p className="hero-sub">
              Post what you need once. Matching workers in your city send real quotations.
              Compare them side by side, pick the one you trust, and track the job to completion.
            </p>
            <div className="hero-actions">
              <button type="button" className="btn btn-light" onClick={startRequest}>
                Post a service request
              </button>
              <Link to="/signup/worker" className="btn btn-outline-light">
                Work with ServiceHub
              </Link>
            </div>
            <div className="hero-points">
              <span><i className="bi bi-check2-circle" /> Category + location matching</span>
              <span><i className="bi bi-check2-circle" /> One quotation per worker</span>
              <span><i className="bi bi-check2-circle" /> Verified booking status</span>
            </div>
          </div>

          <aside className="hero-panel" aria-label="Example quotation comparison">
            <div className="hero-panel-label">
              <span>How a request looks</span>
              <span>Example</span>
            </div>
            <div className="hp-head">
              <span className="hp-icon"><i className="bi bi-stars" /></span>
              <div>
                <h3>Deep cleaning · 2BHK</h3>
                <div className="hp-meta">Hosur · 3 hours · preferred Saturday, 10 AM</div>
              </div>
            </div>
            <div className="hp-quote chosen">
              <div>
                <div className="q-name">Shivam <span className="hp-tag">Chosen</span></div>
                <div className="q-meta">Cleaner · 3 yrs · ★ 4.8</div>
              </div>
              <div className="price">₹1,200</div>
            </div>
            <div className="hp-quote">
              <div>
                <div className="q-name">Ravi</div>
                <div className="q-meta">Cleaner · 1 yr · ★ 4.4</div>
              </div>
              <div className="price">₹1,350</div>
            </div>
            <p className="hp-note">
              <i className="bi bi-info-circle" />
              Illustrative example. Only workers in the same category and serviceable location receive the request.
            </p>
          </aside>
        </div>
      </section>

      <form className="shell search-card" onSubmit={handleSearch}>
        <div className="field">
          <label htmlFor="landing-category">What do you need?</label>
          <select id="landing-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">All service categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="landing-city">Where?</label>
          <input
            id="landing-city"
            placeholder="City, town or village"
            value={city}
            onChange={(event) => setCity(event.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={searching}>
          {searching ? <span className="spinner" /> : <i className="bi bi-search" />}
          Find professionals
        </button>
      </form>
      <p className="shell search-note">
        Free to browse. Registration is only needed when you post a request or quote for one.
      </p>
      {error ? <div className="shell"><div className="alert alert-error mt-2">{error}</div></div> : null}

      <section className="section" id="categories">
        <div className="shell">
          <div className="section-head-row">
            <div className="section-head">
              <span className="eyebrow">Categories</span>
              <h2 className="section-title">Local services, organised</h2>
              <p className="section-sub">
                Every category maps to real registered professionals. Pick one to start your request.
              </p>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={startRequest}>
              Create a request
            </button>
          </div>
          {loading ? (
            <div className="loader-block"><span className="spinner" /> Loading categories…</div>
          ) : (
            <div className="category-grid">
              {categories.map((category) => (
                <Link key={category.id} to={`/signup/customer?categoryId=${category.id}`} className="category-card">
                  <span className="cat-icon"><i className={`bi ${category.icon || 'bi-tools'}`} /></span>
                  <h3>{category.name}</h3>
                  <p>{category.description || 'Find a local professional for this service.'}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section section-alt" id="how-it-works">
        <div className="shell">
          <div className="section-head center">
            <span className="eyebrow">How it works</span>
            <h2 className="section-title">Three steps to the right professional</h2>
            <p className="section-sub">No phone calls, no price guessing. Every step happens in one place.</p>
          </div>
          <div className="steps">
            <div className="step">
              <span className="step-num">1</span>
              <h3>Describe the job</h3>
              <p>
                Choose the category, location, preferred date and time, duration and an optional budget.
                Tell the worker what actually needs doing.
              </p>
            </div>
            <div className="step">
              <span className="step-num">2</span>
              <h3>Compare real quotations</h3>
              <p>
                Matching workers respond with an amount, pricing type, availability and notes.
                Compare rating, experience and total estimate side by side.
              </p>
            </div>
            <div className="step">
              <span className="step-num">3</span>
              <h3>Book and track</h3>
              <p>
                Accept one quotation. The worker confirms, the job moves to in progress, and you
                complete it with a review once the work is done.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <div className="section-head">
            <span className="eyebrow">Quotation workflow</span>
            <h2 className="section-title">What happens to your request</h2>
            <p className="section-sub">
              The platform enforces the order of events, so a job can never be double-booked.
            </p>
          </div>
          <div className="flow">
            <div className="flow-item">
              <em>Step 01</em>
              <strong>Request distributed</strong>
              <span>Only active workers in the same category and city receive it.</span>
            </div>
            <div className="flow-item">
              <em>Step 02</em>
              <strong>Quotations arrive</strong>
              <span>One quotation per worker. You can compare all of them.</span>
            </div>
            <div className="flow-item">
              <em>Step 03</em>
              <strong>One is accepted</strong>
              <span>Competing quotations close and one booking is created.</span>
            </div>
            <div className="flow-item">
              <em>Step 04</em>
              <strong>Job completed</strong>
              <span>The worker confirms, starts and finishes. Then you review.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-alt" id="workers">
        <div className="shell">
          <div className="section-head-row">
            <div className="section-head">
              <span className="eyebrow">Professionals</span>
              <h2 className="section-title">
                {results ? 'Search results' : 'Featured professionals'}
              </h2>
              <p className="section-sub">
                Live profiles from the ServiceHub database. Ratings appear only after completed jobs.
              </p>
            </div>
            {results ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setResults(null)}>
                Show featured
              </button>
            ) : null}
          </div>

          {loading ? (
            <div className="loader-block"><span className="spinner" /> Loading professionals…</div>
          ) : shownWorkers.length === 0 ? (
            <div className="card card-pad">
              <EmptyState
                icon="bi-person-plus"
                title={results ? 'No professionals matched that search' : 'No professionals listed yet'}
                message={
                  results
                    ? 'Try another category or clear the location filter. New workers appear as soon as they register.'
                    : 'Registered workers will appear here automatically. Professionals can create a profile in a few minutes.'
                }
                action={<Link to="/signup/worker" className="btn btn-primary btn-sm">Join as a professional</Link>}
              />
            </div>
          ) : (
            <div className="worker-grid">
              {shownWorkers.map((worker) => <WorkerCard key={worker.workerProfileId} worker={worker} />)}
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="shell split">
          <div>
            <span className="eyebrow">Why ServiceHub</span>
            <h2 className="section-title">Built for trust, not just listings</h2>
            <p className="section-sub">
              A quotation marketplace only works when the rules are visible. ServiceHub keeps them explicit.
            </p>
          </div>
          <div className="benefit-list">
            <div className="benefit">
              <span className="benefit-icon"><i className="bi bi-geo-alt" /></span>
              <div>
                <h4>Real location matching</h4>
                <p>City, area and PIN-code service areas — including villages and towns, not just metros.</p>
              </div>
            </div>
            <div className="benefit">
              <span className="benefit-icon"><i className="bi bi-shield-check" /></span>
              <div>
                <h4>One confirmed booking per request</h4>
                <p>Transactions and row locks make double acceptance impossible, even with two open tabs.</p>
              </div>
            </div>
            <div className="benefit">
              <span className="benefit-icon"><i className="bi bi-star" /></span>
              <div>
                <h4>Ratings from completed work only</h4>
                <p>A review requires a completed booking, and only that customer can leave it.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="shell">
          <div className="section-head center">
            <span className="eyebrow">Social proof</span>
            <h2 className="section-title">What people say</h2>
            <p className="section-sub">
              ServiceHub is a new project, so these are illustrative samples — not real customer reviews.
            </p>
          </div>
          <div className="testimonials">
            {TESTIMONIALS.map((testimonial) => (
              <div className="testimonial" key={testimonial.name + testimonial.role}>
                <span className="demo-label"><i className="bi bi-info-circle" /> Demo testimonial</span>
                <p>“{testimonial.text}”</p>
                <div className="testimonial-who">
                  <span className="avatar avatar-sm">{initials(testimonial.name)}</span>
                  <div>
                    <div className="strong small">{testimonial.name}</div>
                    <div className="muted small">{testimonial.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="shell">
          <div className="cta-band">
            <div>
              <h2>Have a skill your neighbours need?</h2>
              <p>
                Create a worker profile with your trade, rates and service areas. Receive only
                requests you can actually take.
              </p>
            </div>
            <Link to="/signup/worker" className="btn btn-light">Create a worker profile</Link>
          </div>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="shell">
          <div className="section-head center">
            <span className="eyebrow">FAQ</span>
            <h2 className="section-title">Straight answers</h2>
          </div>
          <div className="faq-list">
            {FAQS.map((faq, index) => (
              <div className="faq-item" key={faq.q}>
                <button
                  type="button"
                  className="faq-question"
                  onClick={() => setOpenFaq(openFaq === index ? -1 : index)}
                  aria-expanded={openFaq === index}
                >
                  <span>{faq.q}</span>
                  <i className={`bi ${openFaq === index ? 'bi-dash' : 'bi-plus'}`} />
                </button>
                {openFaq === index ? <div className="faq-answer"><p>{faq.a}</p></div> : null}
              </div>
            ))}
          </div>
          <div className="trust-note mt-4">
            <i className="bi bi-shield-lock" />
            <span>
              Passwords are hashed with BCrypt and sessions use signed JWTs that expire after one
              hour. Customers see only their own requests and bookings. Workers see only requests
              in their category and service area, and customer contact details are shared only
              after a booking is confirmed. This is a demonstration project: it is not a
              production payment or identity platform.
            </span>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
