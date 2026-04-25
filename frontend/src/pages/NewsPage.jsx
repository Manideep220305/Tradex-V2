import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import toast from 'react-hot-toast';
import './NewsPage.css';

const formatTime = (timestamp) => {
  if (!timestamp) return 'Unknown time';
  const value = Number(timestamp);
  const ms = value > 1_000_000_000_000 ? value : value * 1000;
  return new Date(ms).toLocaleString('en-IN', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDateLabel = () =>
  new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

const HeadlineLink = ({ article, className }) => (
  <h3 className={className}>
    {article?.url ? (
      <a href={article.url} target="_blank" rel="noopener noreferrer">
        {article.headline}
      </a>
    ) : (
      article?.headline || 'Untitled story'
    )}
  </h3>
);

const CompactStory = ({ article }) => (
  <article className="compact-story">
    <div className="story-meta">
      <span>{article.source || 'Unknown source'}</span>
      <span>{formatTime(article.datetime)}</span>
    </div>
    <HeadlineLink article={article} className="story-headline" />
    {article.summary ? <p>{article.summary}</p> : null}
    {article.symbol ? <span className="story-symbol">{article.symbol}</span> : null}
  </article>
);

const NewsPage = () => {
  const API_BASE = import.meta.env.VITE_API_URL;
  const { getToken } = useAuth();

  const [digest, setDigest] = useState({
    marketImpact: [],
    portfolio: [],
    watchlist: [],
    meta: { portfolioSymbols: 0, watchlistSymbols: 0 },
  });
  const [loading, setLoading] = useState(true);

  const getAuthConfig = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      throw new Error('Not authenticated');
    }
    return { headers: { Authorization: `Bearer ${token}` } };
  }, [getToken]);

  const loadDigest = useCallback(async () => {
    setLoading(true);
    try {
      const config = await getAuthConfig();
      const { data } = await axios.get(`${API_BASE}/api/stocks/news/digest`, config);
      setDigest({
        marketImpact: Array.isArray(data?.marketImpact) ? data.marketImpact : [],
        portfolio: Array.isArray(data?.portfolio) ? data.portfolio : [],
        watchlist: Array.isArray(data?.watchlist) ? data.watchlist : [],
        meta: data?.meta || { portfolioSymbols: 0, watchlistSymbols: 0 },
      });
    } catch (error) {
      console.error('Failed to load news digest:', error);
      toast.error('Could not load news digest');
      setDigest({
        marketImpact: [],
        portfolio: [],
        watchlist: [],
        meta: { portfolioSymbols: 0, watchlistSymbols: 0 },
      });
    } finally {
      setLoading(false);
    }
  }, [API_BASE, getAuthConfig]);

  useEffect(() => {
    loadDigest();
  }, [loadDigest]);

  const leadStory = digest.marketImpact[0] || null;
  const wireStories = digest.marketImpact.slice(1, 9);

  const tickerItems = useMemo(() => {
    const items = digest.marketImpact.slice(0, 6).map((story) => story.headline);
    return items.length ? items : ['Waiting for market-impact headlines...'];
  }, [digest.marketImpact]);

  return (
    <div className="news-shell">
      <header className="news-masthead">
        <div className="masthead-row">
          <span className="masthead-tag">TradeX News Desk</span>
          <span className="masthead-date">{formatDateLabel()}</span>
        </div>
        <h1>Market Headlines</h1>
        <p>
          Focused news stream for macro market movers, your portfolio symbols, and your watchlist.
        </p>

        <div className="masthead-stats">
          <div>
            <span>Market Impact</span>
            <strong>{digest.marketImpact.length}</strong>
          </div>
          <div>
            <span>Portfolio Symbols</span>
            <strong>{digest.meta?.portfolioSymbols || 0}</strong>
          </div>
          <div>
            <span>Watchlist Symbols</span>
            <strong>{digest.meta?.watchlistSymbols || 0}</strong>
          </div>
          <button className="refresh-btn" onClick={loadDigest} disabled={loading}>
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </header>

      <section className="ticker-strip" aria-label="Breaking news">
        <div className="ticker-label">Breaking</div>
        <div className="ticker-body">
          {tickerItems.map((text, idx) => (
            <span key={`${text}-${idx}`}>{text}</span>
          ))}
        </div>
      </section>

      <section className="news-grid-top">
        <article className="panel lead-panel">
          <div className="panel-title">Global Market Impact</div>
          {leadStory ? (
            <>
              {leadStory.image ? <img className="lead-image" src={leadStory.image} alt={leadStory.headline} /> : null}
              <div className="lead-content">
                <div className="story-meta">
                  <span>{leadStory.source || 'Unknown source'}</span>
                  <span>{formatTime(leadStory.datetime)}</span>
                </div>
                <HeadlineLink article={leadStory} className="lead-headline" />
                {leadStory.summary ? <p className="lead-summary">{leadStory.summary}</p> : null}
              </div>
            </>
          ) : (
            <p className="empty-copy">No high-impact stories right now.</p>
          )}
        </article>

        <aside className="panel wire-panel">
          <div className="panel-title">Market Wire</div>
          {loading ? (
            <p className="empty-copy">Loading market wire...</p>
          ) : wireStories.length ? (
            <div className="wire-list">
              {wireStories.map((article) => (
                <CompactStory key={`${article.id}-wire`} article={article} />
              ))}
            </div>
          ) : (
            <p className="empty-copy">No additional wire stories.</p>
          )}
        </aside>
      </section>

      <section className="news-grid-bottom">
        <article className="panel">
          <div className="panel-title">Portfolio Radar</div>
          {loading ? (
            <p className="empty-copy">Loading portfolio radar...</p>
          ) : digest.portfolio.length ? (
            <div className="stack-list">
              {digest.portfolio.map((article) => (
                <CompactStory key={`${article.id}-portfolio`} article={article} />
              ))}
            </div>
          ) : (
            <p className="empty-copy">No portfolio-linked headlines right now.</p>
          )}
        </article>

        <article className="panel">
          <div className="panel-title">Watchlist Radar</div>
          {loading ? (
            <p className="empty-copy">Loading watchlist radar...</p>
          ) : digest.watchlist.length ? (
            <div className="stack-list">
              {digest.watchlist.map((article) => (
                <CompactStory key={`${article.id}-watchlist`} article={article} />
              ))}
            </div>
          ) : (
            <p className="empty-copy">Add symbols to watchlist to unlock this panel.</p>
          )}
        </article>
      </section>
    </div>
  );
};

export default NewsPage;
