import { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '@clerk/clerk-react';

const ProPage = () => {
  const API_BASE = import.meta.env.VITE_API_URL || 'https://tradex-ts78.onrender.com';
  const { getToken } = useAuth();
  const [isPro, setIsPro] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);

  const getAuthConfig = async () => {
    const token = await getToken();

    if (!token) {
      throw new Error('Not authenticated');
    }

    return { headers: { Authorization: `Bearer ${token}` } };
  };

  useEffect(() => {
    const loadMembershipStatus = async () => {
      try {
        const config = await getAuthConfig();
        const { data } = await axios.get(`${API_BASE}/api/users/profile`, config);
        setIsPro(Boolean(data?.isPro));
      } catch (_error) {
        setIsPro(false);
      } finally {
        setCheckingStatus(false);
      }
    };

    loadMembershipStatus();
  }, []);

  const handleUpgrade = async () => {
    setLoading(true);
    setTimeout(async () => {
      try {
        const config = await getAuthConfig();
        await axios.post(`${API_BASE}/api/payment/mock-success`, {}, config);
        setIsPro(true);
        toast.success('Upgrade successful. Welcome to Pro.');
      } catch (_error) {
        toast.error('Upgrade failed');
      } finally {
        setLoading(false);
      }
    }, 2000);
  };

  if (checkingStatus) {
    return (
      <div style={{ padding: '40px', color: 'white', maxWidth: '1000px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', color: '#888' }}>Loading membership status...</div>
      </div>
    );
  }

  return (
    <div style={{ padding: '40px', color: 'white', maxWidth: '1000px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '2.5rem', marginBottom: '10px' }}>Your Membership</h1>
      <p style={{ color: '#888', marginBottom: '40px' }}>Manage your plan and billing details.</p>

      {isPro ? (
        <div className="glass-panel" style={{ padding: '40px', border: '1px solid #00E676', background: 'rgba(0, 230, 118, 0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ color: '#00E676', fontSize: '2rem', marginBottom: '10px' }}>PRO PLAN ACTIVE</h2>
              <p style={{ color: '#ccc' }}>Next billing date: <b>January 10, 2027</b></p>
            </div>
            <div style={{ fontSize: '4rem' }}>PRO</div>
          </div>
          <hr style={{ borderColor: 'rgba(255,255,255,0.1)', margin: '30px 0' }} />
          <h3>Your Benefits:</h3>
          <ul style={{ listStyle: 'none', padding: 0, marginTop: '20px', lineHeight: '2' }}>
            <li>AI Financial Analyst (Gemini)</li>
            <li>Unlimited Portfolio Tracking</li>
            <li>Real-time Market Data</li>
            <li>Priority Support</li>
          </ul>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: '40px', border: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ fontSize: '2rem', marginBottom: '10px' }}>Free Plan</h2>
              <p style={{ color: '#888' }}>You are currently on the basic tier.</p>
            </div>
          </div>
          <hr style={{ borderColor: 'rgba(255,255,255,0.1)', margin: '30px 0' }} />

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1 }}>
              <h3>Why Upgrade?</h3>
              <ul style={{ listStyle: 'none', padding: 0, marginTop: '20px', lineHeight: '2', color: '#ccc' }}>
                <li>Unlock AI Analyst</li>
                <li>Advanced charts</li>
                <li>Faster data refresh</li>
              </ul>
            </div>

            <div style={{ flex: 1, background: 'rgba(255,255,255,0.05)', padding: '30px', borderRadius: '12px', textAlign: 'center' }}>
              <h3 style={{ fontSize: '1.5rem' }}>Pro Tier</h3>
              <h1 style={{ fontSize: '3rem', margin: '15px 0', color: '#00E676' }}>$500<span style={{ fontSize: '1rem', color: '#888' }}>/mo</span></h1>
              <button
                onClick={handleUpgrade}
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '15px',
                  background: '#00E676',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '1.1rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? 'Processing...' : 'Upgrade Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProPage;
