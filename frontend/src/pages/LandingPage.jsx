import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import './LandingPage.css';

/* ── Static data ─────────────────────────────────── */
const WATCHLIST_PREVIEW = [
  { sym: 'AAPL', chg: '+0.84%', up: true  },
  { sym: 'NVDA', chg: '+3.41%', up: true,  active: true },
  { sym: 'MSFT', chg: '+1.09%', up: true  },
  { sym: 'TSLA', chg: '-1.14%', up: false },
  { sym: 'META', chg: '+0.55%', up: true  },
];

const CANDLES = [
  [55,  78, 92, 118, true ],
  [115, 68, 82, 108, true ],
  [175, 86, 98, 116, false],
  [235, 54, 70,  96, true ],
  [295, 42, 56,  80, true ],
  [355, 60, 74,  92, false],
  [415, 28, 42,  60, true ],
  [475, 20, 32,  50, true ],
];

const FEATURES = [
  { title: 'Live Price Engine',       desc: 'Real-time quote snapshots with smart caching — make decisions on actual market data, not stale numbers.', icon: <IconBolt /> },
  { title: 'Guided Buy & Sell Flow',  desc: 'Trade with confidence: quantity checks, estimated cost preview, wallet validation, and instant feedback.', icon: <IconZap /> },
  { title: 'Portfolio Intelligence',  desc: 'Track invested cost, current value, and unrealized P&L per holding in a single clean screen.', icon: <IconChart /> },
  { title: 'Transaction Ledger',      desc: 'Every buy and sell timestamped and logged. Build a track record and review every decision you made.', icon: <IconList /> },
  { title: 'Gemini AI Analyst',       desc: 'Ask portfolio-aware questions. Get concise, actionable guidance based on your actual open positions.', icon: <IconBrain /> },
  { title: 'Risk-Free Capital',       desc: 'Practice with $50K virtual funds. Build real conviction in your strategy before committing live money.', icon: <IconShield /> },
];

const TICKERS = [
  { sym: 'AAPL',  val: '+0.84%', up: true  },
  { sym: 'NVDA',  val: '+3.41%', up: true  },
  { sym: 'MSFT',  val: '+1.09%', up: true  },
  { sym: 'AMZN',  val: '-0.42%', up: false },
  { sym: 'TSLA',  val: '-1.14%', up: false },
  { sym: 'META',  val: '+0.55%', up: true  },
  { sym: 'GOOGL', val: '+0.72%', up: true  },
  { sym: 'BRK.B', val: '+0.18%', up: true  },
  { sym: 'JPM',   val: '-0.31%', up: false },
  { sym: 'AMD',   val: '+2.05%', up: true  },
];

const STEPS = [
  { num: '01', title: 'Create your account',   desc: 'Sign up in seconds and unlock a $50K virtual wallet with no credit card required.', icon: <IconUser /> },
  { num: '02', title: 'Build your watchlist',  desc: 'Add the symbols you want to track. Switch context and analyse charts in one click.', icon: <IconEye /> },
  { num: '03', title: 'Execute & improve',     desc: 'Place trades, review every outcome, then ask the AI analyst to help refine your strategy.', icon: <IconTarget /> },
];

const TRUST_ITEMS = [
  {
    title: 'Backend-first market data',
    desc: 'Provider keys stay on the server while the app serves quotes, candles, news, profiles, and metrics through protected API routes.',
    meta: 'Finnhub + Twelve Data',
  },
  {
    title: 'Auditable practice account',
    desc: 'Wallet movements, buys, sells, holdings, and transaction history are stored in Postgres so every simulated decision can be reviewed.',
    meta: 'Supabase Postgres',
  },
  {
    title: 'Portfolio-aware AI',
    desc: 'The analyst chat uses your current holdings and cash context, then keeps guidance short so it supports practice instead of replacing judgment.',
    meta: 'Gemini API',
  },
];

/* ── Icon Components ─────────────────────────────── */
function IconBolt() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>; }
function IconZap() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 8 12 12 14 14"/></svg>; }
function IconChart() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>; }
function IconList() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>; }
function IconBrain() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a4 4 0 0 1 4 4c0 .34-.04.67-.1 1H17a3 3 0 0 1 3 3 3 3 0 0 1-1.5 2.6A3 3 0 0 1 17 18h-1v2a2 2 0 0 1-4 0v-2H8a3 3 0 0 1-2.5-4.4A3 3 0 0 1 4 10a3 3 0 0 1 3-3h.1A4 4 0 0 1 12 2z"/></svg>; }
function IconShield() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>; }
function IconUser() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>; }
function IconEye() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>; }
function IconTarget() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>; }

/* ── Component ───────────────────────────────────── */
const LandingPage = () => {
  const { isSignedIn } = useAuth();
  const loginTarget    = isSignedIn ? '/dashboard' : '/login';
  const signupTarget   = isSignedIn ? '/dashboard' : '/register';

  /* Scroll-reveal observer */
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('revealed'); }),
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );
    document.querySelectorAll('.reveal').forEach(el => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  return (
    <div className="lp-wrap">
      {/* Dynamic Background */}
      <div className="lp-bg-ambient" />
      <div className="lp-bg-grid" />

      {/* ── HEADER ─────────────────────────────────── */}
      <header className="lp-header-container">
        <div className="lp-logo-large">Trade<span className="lp-accent">X</span></div>
        
        <nav className="lp-floating-nav">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <a href="#trust">Trust</a>
        </nav>
        
        <div className="lp-top-right-actions">
          <Link to={loginTarget} className="lp-link-white">Log in</Link>
          <Link to={signupTarget} className="lp-btn-primary">Get started</Link>
        </div>
      </header>

      {/* ── HERO ───────────────────────────────────── */}
      <header className="lp-hero" id="top">
        <div className="lp-hero-copy">
          <div className="lp-eyebrow">
            <span className="lp-dot" />
            Paper trading · Real intelligence
          </div>
          <h1 className="lp-h1">
            Your edge,<br />
            <span className="lp-gradient">engineered.</span>
          </h1>
          <p className="lp-hero-sub">
            Real market data. A personal AI analyst. Zero capital at risk.
            TradeX is where disciplined traders learn to execute before going live.
          </p>
          <div className="lp-cta-row">
            <Link to={signupTarget} className="lp-btn-primary lp-btn-lg">Start for free</Link>
            <Link to={loginTarget} className="lp-btn-ghost">
              View dashboard
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </Link>
          </div>
          <div className="lp-hero-stats">
            <div className="lp-hstat"><strong>$50K</strong><span>Virtual capital</span></div>
            <div className="lp-hstat-sep" />
            <div className="lp-hstat"><strong>Clerk</strong><span>Secure sign-in</span></div>
            <div className="lp-hstat-sep" />
            <div className="lp-hstat"><strong>SQL</strong><span>Trade ledger</span></div>
          </div>
        </div>

        {/* Dashboard mockup */}
        <div className="lp-hero-visual">
          <div className="lp-hero-glow" />
          <div className="lp-mockup">
            {/* Chrome bar */}
            <div className="lp-mockup-chrome">
              <div className="lp-chrome-dots"><i/><i/><i/></div>
              <span className="lp-chrome-title">TradeX · Dashboard</span>
              <span className="lp-live-pill"><b/>LIVE</span>
            </div>
            {/* Body */}
            <div className="lp-mockup-body">
              {/* Sidebar */}
              <div className="lp-mock-sidebar">
                <div className="lp-mock-sb-label">Watchlist</div>
                {WATCHLIST_PREVIEW.map(s => (
                  <div key={s.sym} className={`lp-mock-stock ${s.active ? 'active' : ''}`}>
                    <span className="lp-ms-sym">{s.sym}</span>
                    <span className={`lp-ms-chg ${s.up ? 'pos' : 'neg'}`}>{s.chg}</span>
                  </div>
                ))}
              </div>
              {/* Chart area */}
              <div className="lp-mock-chart">
                <div className="lp-mock-chart-top">
                  <div>
                    <span className="lp-mc-sym">NVDA</span>
                    <span className="lp-mc-price">$891.34</span>
                    <span className="lp-mc-up">▲ 3.41%</span>
                  </div>
                  <div className="lp-tf-pills">
                    <span className="active">1D</span><span>1W</span><span>1M</span>
                  </div>
                </div>
                <svg viewBox="0 0 520 148" preserveAspectRatio="none" className="lp-chart-svg">
                  <defs>
                    <linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%"   stopColor="#00e676" stopOpacity="0.20"/>
                      <stop offset="100%" stopColor="#00e676" stopOpacity="0"/>
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="37" x2="520" y2="37" stroke="rgba(255,255,255,0.04)" strokeWidth="1"/>
                  <line x1="0" y1="74" x2="520" y2="74" stroke="rgba(255,255,255,0.04)" strokeWidth="1"/>
                  <line x1="0" y1="111" x2="520" y2="111" stroke="rgba(255,255,255,0.04)" strokeWidth="1"/>
                  {/* Area fill */}
                  <path d="M0,125 C50,112 100,98 150,88 C200,78 250,92 300,72 C350,52 400,42 450,28 L520,22 L520,148 L0,148 Z" fill="url(#lg1)"/>
                  {/* Trend line */}
                  <path d="M0,125 C50,112 100,98 150,88 C200,78 250,92 300,72 C350,52 400,42 450,28 L520,22" fill="none" stroke="#00e676" strokeWidth="2" strokeLinecap="round" className="lp-line-anim"/>
                  {/* Candlesticks */}
                  {CANDLES.map(([x, top, bTop, bBot, bull], i) => (
                    <g key={i}>
                      <line x1={x} y1={top} x2={x} y2={bBot + 8} stroke={bull ? '#00e676' : '#ff4d6d'} strokeWidth="1.2"/>
                      <rect x={x - 5} y={bTop} width="10" height={bBot - bTop} fill={bull ? 'rgba(0,230,118,0.22)' : 'rgba(255,77,109,0.22)'} stroke={bull ? '#00e676' : '#ff4d6d'} strokeWidth="1" rx="1"/>
                    </g>
                  ))}
                  {/* Current price line */}
                  <line x1="0" y1="22" x2="520" y2="22" stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" strokeWidth="1"/>
                </svg>
              </div>
            </div>
          </div>
          {/* Floating stat cards */}
          <div className="lp-float-card lp-fc1">
            <div className="lp-fc-label">Session P&L</div>
            <div className="lp-fc-val pos">+$1,842.30</div>
          </div>
          <div className="lp-float-card lp-fc2">
            <div className="lp-fc-label">AI Context</div>
            <div className="lp-fc-val">Portfolio</div>
          </div>
        </div>
      </header>

      {/* ── PROOF BAR ──────────────────────────────── */}
      <div className="lp-proof-bar">
        {[
          { v: 'Clerk',   l: 'Authentication and sessions' },
          { v: 'Postgres', l: 'Wallet, trades, and watchlist' },
          { v: 'Finnhub', l: 'Quotes, news, and profiles'  },
          { v: 'Twelve',  l: 'Historical chart candles'    },
        ].map((p, i) => (
          <div key={i} className="lp-proof-item">
            <strong>{p.v}</strong>
            <span>{p.l}</span>
          </div>
        ))}
      </div>

      {/* ── FEATURES ───────────────────────────────── */}
      <section className="lp-features" id="features">
        <div className="lp-section-head reveal">
          <div className="lp-kicker">What's inside</div>
          <h2>Everything you need.<br /><span className="lp-gradient">Nothing you don't.</span></h2>
          <p>A focused toolkit built for clarity, execution speed, and disciplined review.</p>
        </div>
        
        <div className="lp-features-grid-wrap reveal">
          <div className="lp-features-grid">
            {FEATURES.map((f) => (
              <div key={f.title} className="lp-fcard">
                <div className="lp-fcard-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TICKER ─────────────────────────────────── */}
      <div className="lp-ticker-wrap" aria-hidden="true">
        <div className="lp-ticker-track">
          {[...TICKERS, ...TICKERS].map((t, i) => (
            <div key={i} className="lp-tick">
              <span className="lp-tick-sym">{t.sym}</span>
              <span className={`lp-tick-val ${t.up ? 'pos' : 'neg'}`}>{t.val}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── HOW IT WORKS ───────────────────────────── */}
      <section className="lp-how" id="how-it-works">
        <div className="lp-section-head reveal">
          <div className="lp-kicker">Getting started</div>
          <h2>Live in under <span className="lp-gradient">60 seconds.</span></h2>
        </div>
        
        <div className="lp-timeline-container reveal">
          <div className="lp-timeline-line"></div>
          {STEPS.map((s) => (
            <div key={s.title} className="lp-timeline-step">
              <div className="lp-timeline-dot">
                <div className="lp-timeline-icon">{s.icon}</div>
              </div>
              <div className="lp-timeline-content">
                <div className="lp-step-num">{s.num}</div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── TRUST ───────────────────────────── */}
      <section className="lp-trust" id="trust">
        <div className="lp-section-head reveal">
          <div className="lp-kicker">Built honestly</div>
          <h2>No fake hype.<br /><span className="lp-gradient">Just the stack.</span></h2>
          <p>TradeX shows its work: real integrations, protected user flows, and an auditable paper-trading record.</p>
        </div>
        <div className="lp-trust-grid">
          {TRUST_ITEMS.map((item, i) => (
            <div key={item.title} className={`lp-trust-card reveal lp-d${i}`}>
              <div className="lp-trust-meta">{item.meta}</div>
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA BAND ───────────────────────────────── */}
      <section className="lp-cta-band reveal">
        <div className="lp-cta-glow" />
        <div className="lp-cta-kicker">Paper trading, built for practice</div>
        <h2>Ready to trade smarter?</h2>
        <p>Start with $50K virtual capital. No credit card. No real-money risk.</p>
        <div className="lp-cta-actions">
          <Link to={signupTarget} className="lp-btn-primary lp-btn-lg">Create free account</Link>
          <Link to={loginTarget} className="lp-btn-ghost-white">Log in →</Link>
        </div>
      </section>

      {/* ── FOOTER ─────────────────────────────────── */}
      <footer className="lp-footer">
        <div className="lp-footer-grid">
          <div className="lp-footer-brand">
            <div className="lp-logo">Trade<span className="lp-accent">X</span></div>
            <p>A paper trading simulator for serious learners. Practice with real data, zero risk.</p>
            <div className="lp-footer-badge">Made with ♥ in India</div>
          </div>
          <div className="lp-footer-col">
            <h4>Product</h4>
            <ul>
              <li><a href="#features">Features</a></li>
              <li><a href="#how-it-works">How it works</a></li>
              <li><a href="#trust">Trust</a></li>
            </ul>
          </div>
          <div className="lp-footer-col">
            <h4>Account</h4>
            <ul>
              <li><Link to={loginTarget}>Log in</Link></li>
              <li><Link to={signupTarget}>Get started</Link></li>
              <li><Link to="/ai">AI Analyst</Link></li>
            </ul>
          </div>
          <div className="lp-footer-col">
            <h4>Support</h4>
            <ul>
              <li><a href="mailto:support@tradex.app">support@tradex.app</a></li>
              <li>Response within 24h</li>
            </ul>
          </div>
        </div>
        <div className="lp-footer-bottom">
          <p>© 2026 TradeX Technologies. All rights reserved.</p>
          <a href="#top" className="lp-back-top">↑ Back to top</a>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
