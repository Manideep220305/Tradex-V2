import { SignIn, useAuth } from '@clerk/clerk-react';
import { Link, Navigate } from 'react-router-dom';
import './Auth.css';

const LoginPage = () => {
  const { isLoaded, isSignedIn } = useAuth();

  if (isLoaded && isSignedIn) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-container">
        <div className="auth-hero">
          <div>
            <div className="auth-kicker">TradeX access</div>
            <h2>Welcome back.</h2>
            <p className="auth-copy">
              Sign in to continue watching the market, managing your watchlist, and trading from the same dashboard.
            </p>
          </div>

          <div className="auth-stats">
            <div className="auth-stat">
              <span className="auth-stat-label">Chart source</span>
              <strong>Twelve Data</strong>
            </div>
            <div className="auth-stat">
              <span className="auth-stat-label">Live data</span>
              <strong>Finnhub</strong>
            </div>
            <div className="auth-stat">
              <span className="auth-stat-label">Balance</span>
              <strong>$50,000</strong>
            </div>
          </div>

          <div className="auth-points">
            <div className="auth-point">Live prices, charts, and portfolio in one place.</div>
            <div className="auth-point">Fast login with Clerk, no extra setup.</div>
            <div className="auth-point">Everything syncs to Postgres automatically.</div>
          </div>

          <div className="auth-note">
            Simple enough to learn on, structured enough to deploy later.
          </div>
        </div>

        <div className="auth-form-panel">
          <SignIn
            routing="path"
            path="/login"
            signUpUrl="/register"
            fallbackRedirectUrl="/dashboard"
            appearance={{
              variables: {
                colorPrimary: '#00E676',
                colorBackground: 'transparent',
                colorInputBackground: 'rgba(255,255,255,0.03)',
                colorInputText: '#ffffff',
                colorText: '#ffffff',
                colorTextSecondary: '#a6adbb',
              },
              elements: {
                card: {
                  backgroundColor: 'transparent',
                  boxShadow: 'none',
                  border: '0',
                  padding: '0',
                  width: '100%',
                },
                rootBox: { width: '100%' },
                headerTitle: { display: 'none' },
                headerSubtitle: { display: 'none' },
                footerAction: { display: 'none' },
                socialButtonsBlockButton: {
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  color: '#f0f4f8',
                },
                socialButtonsBlockButtonText: { color: '#f0f4f8', fontWeight: 700 },
                socialButtonsBlockButtonBadge: { display: 'none' },
                socialButtonsBlockButtonLastUsed: { display: 'none' },
                formButtonPrimary: {
                  backgroundColor: '#00E676',
                  color: '#04100a',
                  fontWeight: 800,
                },
                formFieldInput: {
                  backgroundColor: '#e8f0fe',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#05070a',
                },
                identityPreviewText: { color: '#f0f4f8' },
                dividerLine: { backgroundColor: 'rgba(255,255,255,0.12)' },
              },
            }}
          />

          <p className="auth-footer">
            New to TradeX?{' '}
            <Link to="/register" style={{ color: '#00E676', textDecoration: 'none', fontWeight: 'bold' }}>
              Create Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
