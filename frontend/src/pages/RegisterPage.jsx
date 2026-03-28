import { SignUp, useAuth } from '@clerk/clerk-react';
import { Link, Navigate } from 'react-router-dom';
import './Auth.css';

const RegisterPage = () => {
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
            <h2>Create your account.</h2>
            <p className="auth-copy">
              Start with a wallet, build a watchlist, and place simulated trades in a clean market dashboard.
            </p>
          </div>

          <div className="auth-stats">
            <div className="auth-stat">
              <span className="auth-stat-label">Start balance</span>
              <strong>$50,000</strong>
            </div>
            <div className="auth-stat">
              <span className="auth-stat-label">Setup</span>
              <strong>Clerk + Postgres</strong>
            </div>
            <div className="auth-stat">
              <span className="auth-stat-label">Charts</span>
              <strong>Real history</strong>
            </div>
          </div>

          <div className="auth-points">
            <div className="auth-point">One-click Clerk signup with email or SSO.</div>
            <div className="auth-point">Your data stays linked to Postgres from day one.</div>
            <div className="auth-point">Trade history, watchlist, and portfolio all stay synced.</div>
          </div>

          <div className="auth-note">
            You’ll land directly in the dashboard after signup, ready to trade.
          </div>
        </div>

        <div className="auth-form-panel">
          <SignUp
            routing="path"
            path="/register"
            signInUrl="/login"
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
                card: 'shadow-none bg-transparent border-0 p-0 w-full',
                rootBox: 'w-full',
                headerTitle: 'hidden',
                headerSubtitle: 'hidden',
                footerAction: 'hidden',
                socialButtonsBlockButton: 'border border-white/10 bg-white/5 hover:bg-white/10 text-white',
                formButtonPrimary: 'bg-[#00E676] text-black hover:bg-[#22f08a]',
                formFieldInput: 'bg-[#0a0a0a] border border-white/10 text-white',
                identityPreviewText: 'text-white',
                dividerLine: 'bg-white/10',
              },
            }}
          />

          <p className="auth-footer">
            Already have an account?{' '}
            <Link to="/login" style={{ color: '#00E676', textDecoration: 'none', fontWeight: 'bold' }}>
              Log In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
