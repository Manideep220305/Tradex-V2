import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '@clerk/clerk-react';
import './Chat.css';

const ChatPage = () => {
  const API_BASE = import.meta.env.VITE_API_URL || 'https://tradex-ts78.onrender.com';
  const { getToken, userId } = useAuth();
  const storageKey = userId ? `tradeX_chat_history_${userId}` : 'tradeX_chat_history_guest';

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [processing, setProcessing] = useState(false);

  const messagesEndRef = useRef(null);

  const getAuthConfig = async () => {
    const token = await getToken();

    if (!token) {
      throw new Error('Not authenticated');
    }

    return { headers: { Authorization: `Bearer ${token}` } };
  };

  useEffect(() => {
    const savedChat = localStorage.getItem(storageKey);
    if (savedChat) {
      setMessages(JSON.parse(savedChat));
      return;
    }

    setMessages([{ sender: 'ai', text: "Hello. I'm your TradeX AI Analyst." }]);
  }, [storageKey]);

  useEffect(() => {
    if (messages.length === 0) {
      return;
    }

    localStorage.setItem(storageKey, JSON.stringify(messages));
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, storageKey]);

  useEffect(() => {
    const loadProfile = async () => {
      if (!userId) {
        setCheckingAccess(false);
        return;
      }

      try {
        const config = await getAuthConfig();
        const { data } = await axios.get(`${API_BASE}/api/users/profile`, config);
        setIsPro(Boolean(data?.isPro));
      } catch (_error) {
        setIsPro(false);
      } finally {
        setCheckingAccess(false);
      }
    };

    loadProfile();
  }, [userId]);

  const handleConfirmPayment = async () => {
    setProcessing(true);
    setTimeout(async () => {
      try {
        const config = await getAuthConfig();
        await axios.post(`${API_BASE}/api/payment/mock-success`, {}, config);
        setIsPro(true);
        setShowModal(false);
        toast.success('Welcome to Pro.');
      } catch (_error) {
        toast.error('Transaction failed');
      } finally {
        setProcessing(false);
      }
    }, 2500);
  };

  const handleSend = async () => {
    if (!input.trim()) {
      return;
    }

    const userMessage = input;
    setMessages((prev) => [...prev, { sender: 'user', text: userMessage }]);
    setInput('');
    setLoading(true);

    try {
      const config = await getAuthConfig();

      const portfolioRes = await axios.get(`${API_BASE}/api/trade/portfolio`, config);
      const rawPortfolio = Array.isArray(portfolioRes.data) ? portfolioRes.data : [];

      const enrichedPortfolio = await Promise.all(
        rawPortfolio.map(async (item) => {
          try {
            const priceRes = await axios.get(`${API_BASE}/api/stocks/${item.stockSymbol}`, config);
            return {
              symbol: item.stockSymbol,
              qty: item.quantity,
              avgPrice: item.averagePrice,
              currentPrice: priceRes.data.price,
            };
          } catch (_error) {
            return {
              symbol: item.stockSymbol,
              qty: item.quantity,
              avgPrice: item.averagePrice,
              currentPrice: null,
            };
          }
        })
      );

      const { data } = await axios.post(
        `${API_BASE}/api/ai/chat`,
        { message: userMessage, portfolioContext: enrichedPortfolio },
        config
      );

      setMessages((prev) => [...prev, { sender: 'ai', text: data.reply }]);
    } catch (error) {
      console.error('AI Error:', error);
      setMessages((prev) => [
        ...prev,
        { sender: 'ai', text: "I'm having trouble accessing market data right now." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (checkingAccess) {
    return (
      <div className="chat-container" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ color: '#888' }}>Loading AI access...</div>
      </div>
    );
  }

  if (!isPro) {
    return (
      <div className="chat-container" style={{ position: 'relative', justifyContent: 'center', alignItems: 'center', textAlign: 'center', height: '80vh' }}>
        <div className="glass-panel" style={{ padding: '40px', maxWidth: '500px', border: '1px solid rgba(255,255,255,0.1)' }}>
          <h2 style={{ marginBottom: '10px' }}>AI Analyst is Locked</h2>
          <p style={{ color: '#aaa', marginBottom: '30px', lineHeight: '1.6' }}>
            Upgrade to <b>TradeX Pro</b> to unlock portfolio-aware analysis.
          </p>
          <button
            onClick={() => setShowModal(true)}
            style={{
              padding: '15px 40px',
              background: '#00E676',
              color: '#000',
              border: 'none',
              borderRadius: '8px',
              fontSize: '1.1rem',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            Unlock for 500
          </button>
        </div>

        {showModal && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              background: 'rgba(0,0,0,0.8)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 1000,
              backdropFilter: 'blur(5px)',
            }}
          >
            <div
              style={{
                background: '#1e1e1e',
                padding: '30px',
                borderRadius: '16px',
                width: '400px',
                border: '1px solid rgba(255,255,255,0.1)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ margin: 0 }}>TradeX Secure Checkout</h3>
                <button onClick={() => !processing && setShowModal(false)} style={{ background: 'none', border: 'none', color: '#666', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
              </div>

              <div style={{ background: '#111', padding: '15px', borderRadius: '8px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#888', fontSize: '0.9rem', marginBottom: '5px' }}>
                  <span>Item</span>
                  <span>Price</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fff', fontWeight: 'bold' }}>
                  <span>Pro Membership</span>
                  <span>500.00</span>
                </div>
              </div>

              <button
                onClick={handleConfirmPayment}
                disabled={processing}
                style={{
                  width: '100%',
                  padding: '15px',
                  background: processing ? '#333' : '#00E676',
                  color: processing ? '#888' : '#000',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: 'bold',
                  fontSize: '1rem',
                  cursor: processing ? 'wait' : 'pointer',
                  transition: '0.2s',
                }}
              >
                {processing ? 'Processing...' : 'Confirm Payment 500'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="chat-container">
      <header className="chat-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <h1>
            Gemini Insights
            <span style={{ fontSize: '0.8rem', color: '#00E676', border: '1px solid #00E676', padding: '2px 8px', borderRadius: '10px', marginLeft: '10px' }}>
              PRO
            </span>
          </h1>

          <button
            onClick={() => {
              if (window.confirm('Clear chat history?')) {
                setMessages([]);
                localStorage.removeItem(storageKey);
              }
            }}
            style={{ background: 'none', border: 'none', color: '#666', fontSize: '0.8rem', cursor: 'pointer' }}
          >
            Clear Chat
          </button>
        </div>
      </header>

      <div className="messages-box">
        {messages.map((msg, index) => (
          <div key={index} className={`message ${msg.sender === 'user' ? 'msg-user' : 'msg-ai'}`}>
            {msg.text}
          </div>
        ))}
        {loading && <div className="message msg-ai" style={{ fontStyle: 'italic' }}>Thinking...</div>}
        <div ref={messagesEndRef} />
      </div>

      <div className="input-area">
        <input
          type="text"
          className="chat-input"
          placeholder="Ask about your stocks..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
        />
        <button className="send-btn" onClick={handleSend}>SEND</button>
      </div>
    </div>
  );
};

export default ChatPage;
