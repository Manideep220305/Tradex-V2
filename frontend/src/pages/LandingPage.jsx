import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import './LandingPage.css';

const LandingPage = () => {
  const { isSignedIn } = useAuth();
  const loginTarget = isSignedIn ? '/dashboard' : '/login';
  const registerTarget = isSignedIn ? '/dashboard' : '/register';

  return (
    <div className="landing-wrapper">
      <div className="background-grid" />

      {/* Floating Navbar */}
      <nav className="floating-navbar">
        <div className="nav-left">
          <div className="logo">Trade<span className="highlight">X</span></div>
        </div>

        <div className="nav-center-pill">
          <a href="#features">Features</a>
          <a href="#market-pulse">Market Pulse</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#testimonials">Testimonials</a>
        </div>

        <div className="nav-right-actions">
          <Link to={loginTarget} className="nav-item">Login</Link>
          <Link to={registerTarget} className="nav-btn">Register</Link>
        </div>
      </nav>

      {/* Hero */}
      <header className="hero-section" id="top">
        <div className="hero-content">
          <span className="eyebrow">Built For Modern Traders</span>
          <h1>
            Read momentum faster,
            <br /> execute cleaner with <span className="highlight">TradeX intelligence</span>.
          </h1>
          <p>
            A green-first workflow for traders: watchlist signals, live moves,
            and AI-assisted decisions inside one focused command center.
          </p>

          <div className="cta-group">
            <Link to={registerTarget} className="btn primary-btn">Start Trading Now</Link>
            <Link to={loginTarget} className="btn ghost-btn">View Dashboard</Link>
          </div>

          <div className="hero-metrics">
            <div>
              <h3>50K</h3>
              <span>Starting Capital</span>
            </div>
            <div>
              <h3>200+</h3>
              <span>Global Symbols</span>
            </div>
            <div>
              <h3>24/7</h3>
              <span>AI Analyst Access</span>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-canvas-grid" />

          <div className="hero-wave-panel">
            <div className="wave-header">
              <span>TRADEX SIGNAL FEED</span>
              <span className="live-dot">LIVE</span>
            </div>

            <div className="wave-track">
              <svg viewBox="0 0 640 220" preserveAspectRatio="none" className="wave-svg">
                <g className="chart-grid-lines">
                  <line x1="0" y1="25" x2="640" y2="25" />
                  <line x1="0" y1="75" x2="640" y2="75" />
                  <line x1="0" y1="125" x2="640" y2="125" />
                  <line x1="0" y1="175" x2="640" y2="175" />
                </g>

                <g className="candles">
                  <line x1="60" y1="138" x2="60" y2="82" className="wick up" />
                  <rect x="52" y="96" width="16" height="32" className="body up" />

                  <line x1="118" y1="148" x2="118" y2="98" className="wick down" />
                  <rect x="110" y="106" width="16" height="30" className="body down" />

                  <line x1="176" y1="132" x2="176" y2="72" className="wick up" />
                  <rect x="168" y="88" width="16" height="34" className="body up" />

                  <line x1="234" y1="122" x2="234" y2="64" className="wick up" />
                  <rect x="226" y="74" width="16" height="36" className="body up" />

                  <line x1="292" y1="154" x2="292" y2="96" className="wick down" />
                  <rect x="284" y="104" width="16" height="38" className="body down" />

                  <line x1="350" y1="129" x2="350" y2="74" className="wick up" />
                  <rect x="342" y="90" width="16" height="28" className="body up" />

                  <line x1="408" y1="116" x2="408" y2="58" className="wick up" />
                  <rect x="400" y="70" width="16" height="34" className="body up" />

                  <line x1="466" y1="126" x2="466" y2="68" className="wick up" />
                  <rect x="458" y="78" width="16" height="36" className="body up" />

                  <line x1="524" y1="112" x2="524" y2="56" className="wick up" />
                  <rect x="516" y="68" width="16" height="32" className="body up" />

                  <line x1="582" y1="118" x2="582" y2="64" className="wick up" />
                  <rect x="574" y="72" width="16" height="34" className="body up" />
                </g>

                <polyline className="trend-line" points="20,152 80,122 140,132 200,106 260,98 320,122 380,92 440,84 500,72 560,78 620,64" />
              </svg>
            </div>

            <div className="wave-footer">
              <div>
                <p>Session P&L</p>
                <strong className="green">+$1,842.30</strong>
              </div>
              <div>
                <p>Execution Speed</p>
                <strong>37ms</strong>
              </div>
              <div>
                <p>Signal Confidence</p>
                <strong className="green">88%</strong>
              </div>
            </div>
          </div>

          <div className="floating-card card-1">
            <div className="card-meta">
              <span>NVDA</span>
              <span>Momentum Breakout</span>
            </div>
            <span className="green">+3.45%</span>
          </div>

          <div className="floating-card card-2">
            <div className="card-meta">
              <span>AAPL</span>
              <span>Retest Zone</span>
            </div>
            <span className="green">+0.89%</span>
          </div>

          <div className="floating-card card-3">
            <div className="card-meta">
              <span>META</span>
              <span>Weak Breadth</span>
            </div>
            <span className="red">-0.55%</span>
          </div>

          <div className="floating-card card-4">
            <div className="card-meta">
              <span>MSFT</span>
              <span>Trend Continuation</span>
            </div>
            <span className="green">+1.54%</span>
          </div>

          <div className="hero-orb" />
        </div>
      </header>

      {/* 6 Feature Cards */}
      <section className="features-section" id="features">
        <h2>6 Reasons Traders Start With TradeX</h2>
        <p className="section-subtitle">A complete simulation stack to learn and execute with discipline.</p>
        <div className="features-grid six-cards">
          <div className="feature-card reveal-up">
            <h3>Live Price Engine</h3>
            <p>Get real-time quote snapshots with smart caching for fast market decisions.</p>
          </div>
          <div className="feature-card reveal-up delay-1">
            <h3>Guided Buy Flow</h3>
            <p>Trade quickly with quantity checks, estimated cost preview, and instant feedback.</p>
          </div>
          <div className="feature-card reveal-up delay-2">
            <h3>Portfolio Intelligence</h3>
            <p>Track invested value, current value, and P&L per holding in one clean screen.</p>
          </div>
          <div className="feature-card reveal-up">
            <h3>Transaction Ledger</h3>
            <p>Review every buy and sell with full timestamped history and execution details.</p>
          </div>
          <div className="feature-card reveal-up delay-1">
            <h3>AI Analyst Mode</h3>
            <p>Ask portfolio-aware questions and receive concise actionable market guidance.</p>
          </div>
          <div className="feature-card reveal-up delay-2">
            <h3>Risk-Free Capital</h3>
            <p>Practice with virtual funds and improve confidence before live-money trading.</p>
          </div>
        </div>
      </section>

      <section className="market-pulse" id="market-pulse">
        <div className="pulse-copy">
          <h2>Built for signal, not noise.</h2>
          <p>
            Your dashboard stays focused: key symbols, trend snapshots, balance impact,
            and execution controls exactly where you need them.
          </p>
        </div>
        <div className="pulse-strip">
          <div className="pulse-chip">AAPL <span className="green">+0.84%</span></div>
          <div className="pulse-chip">MSFT <span className="green">+1.09%</span></div>
          <div className="pulse-chip">AMZN <span className="red">-0.42%</span></div>
          <div className="pulse-chip">NVDA <span className="green">+2.10%</span></div>
          <div className="pulse-chip">TSLA <span className="red">-1.14%</span></div>
        </div>
      </section>

      <section className="how-section" id="how-it-works">
        <h2>How It Works</h2>
        <div className="steps-grid">
          <article>
            <span>01</span>
            <h3>Create Your Account</h3>
            <p>Sign up and unlock a fresh 50K virtual wallet instantly.</p>
          </article>
          <article>
            <span>02</span>
            <h3>Build Your Watchlist</h3>
            <p>Track symbols you care about and switch context in one click.</p>
          </article>
          <article>
            <span>03</span>
            <h3>Execute & Improve</h3>
            <p>Place trades, review outcomes, and refine strategy with AI insights.</p>
          </article>
        </div>
      </section>

      <section className="testimonial-section" id="testimonials">
        <h2>What New Traders Say</h2>
        <div className="testimonial-grid">
          <blockquote>
            “TradeX made me understand position sizing and risk in one week.”
            <cite>Arjun, Beginner Trader</cite>
          </blockquote>
          <blockquote>
            “The watchlist + AI combo keeps my analysis focused and fast.”
            <cite>Meera, Swing Learner</cite>
          </blockquote>
        </div>
      </section>

      <section className="cta-band">
        <h2>Ready to execute your first strategy?</h2>
        <Link to={registerTarget} className="btn primary-btn">Create Free Account</Link>
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <div>
            <h3 className="logo">Trade<span className="highlight">X</span></h3>
            <p>Trade simulation platform for learning execution, discipline, and risk control.</p>
          </div>
          <div>
            <h4>Product</h4>
            <ul>
              <li><a href="#features">Features</a></li>
              <li><a href="#market-pulse">Market Pulse</a></li>
              <li><a href="#how-it-works">How It Works</a></li>
            </ul>
          </div>
          <div>
            <h4>Account</h4>
            <ul>
              <li><Link to={loginTarget}>Login</Link></li>
              <li><Link to={registerTarget}>Register</Link></li>
              <li><Link to="/pro">Go Pro</Link></li>
            </ul>
          </div>
          <div>
            <h4>Contact</h4>
            <ul>
              <li>support@tradex.app</li>
              <li>Mon-Fri, 9:00-18:00</li>
              <li>Hyderabad, India</li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© 2026 TradeX Technologies. All rights reserved.</p>
          <div>
            <a href="#top">Back to top</a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
