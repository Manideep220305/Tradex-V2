import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import './Chat.css';

/* ── Helpers ──────────────────────────────────────── */
const fmt = (v) =>
  `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Very lightweight markdown → HTML converter for AI replies */
const parseAIText = (text) => {
  if (!text) return '';
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^[-•]\s(.+)/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br/>')
    .replace(/^/, '<p>')
    .replace(/$/, '</p>');
};

const SUGGESTED_PROMPTS = [
  'How is my portfolio performing today?',
  'Which of my holdings has the most risk?',
  'Should I diversify based on my current positions?',
  'What is the outlook for my top holding?',
  'Summarize my portfolio in one paragraph.',
];

/* ── Main Component ───────────────────────────────── */
const ChatPage = () => {
  const API_BASE = import.meta.env.VITE_API_URL;
  const { getToken, userId } = useAuth();
  const storageKey = userId ? `tradeX_chat_history_${userId}` : 'tradeX_chat_history_guest';

  /* Chat state */
  const [messages, setMessages]       = useState([]);
  const [input, setInput]             = useState('');
  const [loading, setLoading]         = useState(false);

  /* Access state */
  const [checkingAccess, setCheckingAccess] = useState(true);

  /* Context state (from portfolio/watchlist) */
  const [ctx, setCtx] = useState({
    portfolio: [],
    watchlist: [],
    balance: 0,
    totalInvested: 0,
    totalValue: 0,
    totalPnL: 0,
    topWinner: null,
    topLoser: null,
    loaded: false,
  });

  const messagesEndRef = useRef(null);

  const getAuthConfig = useCallback(async () => {
    const token = await getToken();
    if (!token) throw new Error('Not authenticated');
    return { headers: { Authorization: `Bearer ${token}` } };
  }, [getToken]);

  /* ── Load chat from localStorage ─────────────────── */
  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) { setMessages(JSON.parse(saved)); return; }
    setMessages([]);
  }, [storageKey]);

  /* ── Persist messages & scroll ────────────────────── */
  useEffect(() => {
    if (messages.length === 0) return;
    localStorage.setItem(storageKey, JSON.stringify(messages));
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, storageKey]);

  /* ── Check access ─────────────────────────────── */
  useEffect(() => {
    if (!userId) { setCheckingAccess(false); return; }
    (async () => {
      try {
        await getAuthConfig();
      } catch {
        // ignore
      }
      finally { setCheckingAccess(false); }
    })();
  }, [userId, getAuthConfig]);

  /* ── Load Context (portfolio + watchlist) ─────────── */
  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const config = await getAuthConfig();
        const [portfolioRes, profileRes] = await Promise.allSettled([
          axios.get(`${API_BASE}/api/trade/portfolio`, config),
          axios.get(`${API_BASE}/api/users/profile`, config),
        ]);

        const holdings = portfolioRes.status === 'fulfilled' && Array.isArray(portfolioRes.value.data)
          ? portfolioRes.value.data : [];
        const profile  = profileRes.status === 'fulfilled' ? profileRes.value.data : {};
        const watchlist = profile?.watchlist || [];
        const balance  = Number(profile?.walletBalance || 0);

        const enriched = await Promise.all(
          holdings.map(async (h) => {
            try {
              const r = await axios.get(`${API_BASE}/api/stocks/${h.stockSymbol}`, config);
              const cur = Number(r.data.price || 0);
              const invested = Number(h.quantity) * Number(h.averagePrice);
              const current  = Number(h.quantity) * cur;
              const pnl      = current - invested;
              const pnlPct   = invested > 0 ? (pnl / invested) * 100 : 0;
              return { symbol: h.stockSymbol, qty: h.quantity, avgPrice: Number(h.averagePrice), currentPrice: cur, invested, current, pnl, pnlPct };
            } catch {
              const invested = Number(h.quantity) * Number(h.averagePrice);
              return { symbol: h.stockSymbol, qty: h.quantity, avgPrice: Number(h.averagePrice), currentPrice: null, invested, current: 0, pnl: 0, pnlPct: 0 };
            }
          })
        );

        const totalInvested = enriched.reduce((s, h) => s + h.invested, 0);
        const totalValue    = enriched.reduce((s, h) => s + h.current, 0);
        const sorted        = [...enriched].filter(h => h.currentPrice).sort((a, b) => b.pnlPct - a.pnlPct);

        setCtx({
          portfolio: enriched,
          watchlist,
          balance,
          totalInvested,
          totalValue,
          totalPnL: totalValue - totalInvested,
          topWinner: sorted[0] || null,
          topLoser:  sorted.length > 1 ? sorted[sorted.length - 1] : null,
          loaded: true,
        });
      } catch (e) {
        console.error('Context load error:', e);
        setCtx(prev => ({ ...prev, loaded: true }));
      }
    })();
  }, [userId, getAuthConfig]);

  /* ── Send message ─────────────────────────────────── */
  const handleSend = async (overrideText) => {
    const text = (overrideText ?? input).trim();
    if (!text) return;

    setMessages(prev => [...prev, { sender: 'user', text }]);
    setInput('');
    setLoading(true);

    try {
      const config = await getAuthConfig();
      const portfolioContext = ctx.portfolio.map(h => ({
        symbol: h.symbol,
        qty: h.qty,
        avgPrice: h.avgPrice,
        currentPrice: h.currentPrice,
      }));

      const { data } = await axios.post(
        `${API_BASE}/api/ai/chat`,
        { message: text, portfolioContext },
        config
      );
      setMessages(prev => [...prev, { sender: 'ai', text: data.reply }]);
    } catch (error) {
      console.error('AI chat request failed:', error);

      let fallbackText = "I'm having trouble connecting right now. Please try again shortly.";
      const status = error?.response?.status;
      const serverReply = error?.response?.data?.reply;

      if (typeof serverReply === 'string' && serverReply.trim()) {
        fallbackText = serverReply;
      } else if (status === 401 || status === 403) {
        fallbackText = 'Session expired. Please sign out and sign in again.';
      }

      setMessages(prev => [...prev, { sender: 'ai', text: fallbackText }]);
    } finally {
      setLoading(false);
    }
  };

  /* ── Render: checking access ──────────────────────── */
  if (checkingAccess) {
    return (
      <div className="ai-page">
        <div className="ai-checking">Checking access…</div>
      </div>
    );
  }

  /* ── Render: locked state ─────────────────────────── */
  /* ── Render: chat ─────────────────────────────────── */
  const hasMessages = messages.length > 0;
  const totalPnLPos = ctx.totalPnL >= 0;

  return (
    <div className="ai-page">

      {/* ── LEFT CONTEXT SIDEBAR ──────────────────────── */}
      <aside className="ai-context-sidebar">
        <div className="ai-sidebar-header">
          <div className="ai-sidebar-label">AI Context</div>
          <div className="ai-sidebar-title">Live Portfolio Data</div>
        </div>

        <div className="ai-context-scroll">
          {!ctx.loaded ? (
            <div className="ctx-loading">Loading context…</div>
          ) : (
            <>
              {/* Portfolio Summary */}
              <div className="ctx-section">
                <div className="ctx-section-label">Portfolio</div>
                <div className="ctx-stat-row">
                  <span className="ctx-stat-label">Cash Balance</span>
                  <span className="ctx-stat-value">{fmt(ctx.balance)}</span>
                </div>
                <div className="ctx-stat-row">
                  <span className="ctx-stat-label">Invested</span>
                  <span className="ctx-stat-value">{fmt(ctx.totalInvested)}</span>
                </div>
                <div className="ctx-stat-row">
                  <span className="ctx-stat-label">Market Value</span>
                  <span className="ctx-stat-value">{fmt(ctx.totalValue)}</span>
                </div>
                <div className="ctx-stat-row">
                  <span className="ctx-stat-label">Unrealized P/L</span>
                  <span className={`ctx-stat-value ${totalPnLPos ? 'green' : 'red'}`}>
                    {totalPnLPos ? '+' : ''}{fmt(ctx.totalPnL)}
                  </span>
                </div>
              </div>

              {/* Holdings */}
              {ctx.portfolio.length > 0 && (
                <div className="ctx-section">
                  <div className="ctx-section-label">Holdings ({ctx.portfolio.length})</div>
                  {ctx.portfolio.slice(0, 5).map((h) => (
                    <div key={h.symbol} className="ctx-holding">
                      <div>
                        <div className="ctx-holding-symbol">{h.symbol}</div>
                        <div className="ctx-holding-sub">{h.qty} shares</div>
                      </div>
                      <div className={`ctx-holding-pnl ${h.pnl >= 0 ? 'green-ctx' : 'red-ctx'}`}
                        style={{ color: h.pnl >= 0 ? 'var(--ai-green)' : 'var(--ai-red)', textAlign: 'right' }}>
                        {h.pnl >= 0 ? '+' : ''}{h.pnlPct.toFixed(1)}%
                        <div style={{ fontSize: '0.68rem', color: 'var(--ai-text-3)', fontWeight: 400 }}>
                          {h.currentPrice ? `$${h.currentPrice.toFixed(2)}` : 'N/A'}
                        </div>
                      </div>
                    </div>
                  ))}
                  {ctx.portfolio.length > 5 && (
                    <div style={{ fontSize: '0.7rem', color: 'var(--ai-text-3)', marginTop: '6px' }}>
                      +{ctx.portfolio.length - 5} more positions
                    </div>
                  )}
                </div>
              )}

              {/* Watchlist */}
              {ctx.watchlist.length > 0 && (
                <div className="ctx-section">
                  <div className="ctx-section-label">Watchlist</div>
                  <div className="ctx-chips">
                    {ctx.watchlist.slice(0, 8).map((s) => (
                      <span key={s.symbol} className="ctx-chip">{s.symbol}</span>
                    ))}
                    {ctx.watchlist.length > 8 && (
                      <span className="ctx-chip">+{ctx.watchlist.length - 8}</span>
                    )}
                  </div>
                </div>
              )}

              {/* Suggested prompts */}
              <div className="ctx-section">
                <div className="ctx-section-label">Suggested</div>
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    className="ctx-prompt-btn"
                    onClick={() => handleSend(p)}
                    disabled={loading}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </aside>

      {/* ── MAIN CHAT AREA ────────────────────────────── */}
      <div className="ai-chat-main">

        {/* Header */}
        <div className="ai-chat-header">
          <div className="ai-header-left">
            <div className="ai-gemini-icon">✦</div>
            <div>
              <div className="ai-header-title">
                Gemini Insights
                {' '}
              </div>
              <div className="ai-header-sub">Portfolio-aware AI analyst · Context loaded</div>
            </div>
          </div>
          <button
            className="ai-clear-btn"
            onClick={() => {
              if (window.confirm('Clear chat history?')) {
                setMessages([]);
                localStorage.removeItem(storageKey);
              }
            }}
          >
            Clear chat
          </button>
        </div>

        {/* Context active indicator banner */}
        {ctx.loaded && ctx.portfolio.length > 0 && (
          <div className="ai-ctx-indicator">
            <div className="ai-ctx-dot" />
            <span className="ai-ctx-text">
              AI has context: {ctx.portfolio.length} position{ctx.portfolio.length !== 1 ? 's' : ''}, 
              {' '}{ctx.watchlist.length} watchlist item{ctx.watchlist.length !== 1 ? 's' : ''}, 
              {' '}{fmt(ctx.balance)} cash balance
            </span>
          </div>
        )}

        {/* Messages */}
        <div className="messages-box">
          {!hasMessages && (
            <div className="chat-welcome">
              <div className="chat-welcome-icon">✦</div>
              <div className="chat-welcome-title">Ask me anything about your portfolio</div>
              <div className="chat-welcome-sub">
                I have full context of your holdings, watchlist, and balance. 
                Use the suggested prompts on the left or type your own question.
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} className={`msg-row ${msg.sender === 'user' ? 'user-row' : ''}`}>
              <div className={`msg-avatar ${msg.sender === 'ai' ? 'ai-avatar' : 'user-avatar'}`}>
                {msg.sender === 'ai' ? '✦' : 'U'}
              </div>
              <div className="msg-bubble-wrap">
                <div className="msg-sender">
                  {msg.sender === 'ai' ? 'Gemini' : 'You'}
                </div>
                {msg.sender === 'ai' ? (
                  <div
                    className="message msg-ai ai-content"
                    dangerouslySetInnerHTML={{ __html: parseAIText(msg.text) }}
                  />
                ) : (
                  <div className="message msg-user">{msg.text}</div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="msg-row">
              <div className="msg-avatar ai-avatar">✦</div>
              <div className="msg-bubble-wrap">
                <div className="msg-sender">Gemini</div>
                <div className="typing-indicator">
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="ai-input-area">
          <div className="ai-input-row">
            <input
              type="text"
              className="chat-input"
              placeholder="Ask about your portfolio, risk, strategy…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
              disabled={loading}
            />
            <button className="send-btn" onClick={() => handleSend()} disabled={loading || !input.trim()}>
              {/* Send arrow SVG */}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
          <div className="ai-input-hint">
            Press <span>Enter</span> to send · Gemini analyses your live portfolio data
          </div>
        </div>

      </div>
    </div>
  );
};

export default ChatPage;

