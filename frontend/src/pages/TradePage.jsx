import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import './Trade.css';
import toast from 'react-hot-toast';

import Watchlist from '../components/dashboard/Watchlist';
import StockChart from '../components/dashboard/StockChart';
import TradePanel from '../components/dashboard/TradePanel';
import MarketStatus from '../components/dashboard/MarketStatus';
import CompanyProfileCard from '../components/dashboard/CompanyProfileCard';

const TradePage = () => {
  const API_BASE = import.meta.env.VITE_API_URL;
  const { getToken } = useAuth();
  
  const [selectedSymbol, setSelectedSymbol] = useState('AAPL');
  const [currentPrice, setCurrentPrice] = useState(0);
  const [priceChange, setPriceChange] = useState(0);
  const [percentChange, setPercentChange] = useState(0);
  const [timeframe, setTimeframe] = useState('1D');
  
  const [watchlist, setWatchlist] = useState([]);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [companyMetrics, setCompanyMetrics] = useState(null);
  const [latestNews, setLatestNews] = useState(null);
  
  const [portfolioSummary, setPortfolioSummary] = useState(null);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [marketMovers, setMarketMovers] = useState({ gainers: [], losers: [] });
  
  const [walletBalance, setWalletBalance] = useState(50000);
  const [loading, setLoading] = useState(false);

  const getAuthConfig = async () => {
    const token = await getToken();
    if (!token) throw new Error('Not authenticated');
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  const loadDashboardOverview = async () => {
    try {
      const config = await getAuthConfig();
      const [portfolioRes, historyRes, moversRes] = await Promise.allSettled([
        axios.get(`${API_BASE}/api/trade/portfolio`, config),
        axios.get(`${API_BASE}/api/trade/history`, config),
        axios.get(`${API_BASE}/api/stocks/movers`, config),
      ]);

      if (portfolioRes.status === 'fulfilled') {
        const holdings = Array.isArray(portfolioRes.value.data) ? portfolioRes.value.data : [];
        
        // Optimize: Use cached price promise map to prevent duplicate requests for the same symbol
        const priceCache = new Map();
        const fetchPrice = (sym) => {
          if (!priceCache.has(sym)) {
            priceCache.set(sym, axios.get(`${API_BASE}/api/stocks/${sym}`, config).catch(() => ({ data: { price: 0 } })));
          }
          return priceCache.get(sym);
        };

        const pricedHoldings = await Promise.all(
          holdings.map(async (holding) => {
            const sym = holding.stockSymbol;
            const quoteRes = await fetchPrice(sym);
            const current = Number(quoteRes.data?.price || 0);
            const invested = Number(holding.quantity) * Number(holding.averagePrice);
            const marketValue = Number(holding.quantity) * current;
            const pnl = marketValue - invested;
            return {
              ...holding,
              currentPrice: current,
              invested,
              marketValue,
              pnl,
              pnlPercent: invested > 0 ? (pnl / invested) * 100 : 0
            };
          })
        );
        
        const investedTotal = pricedHoldings.reduce((sum, i) => sum + i.invested, 0);
        const marketValueTotal = pricedHoldings.reduce((sum, i) => sum + i.marketValue, 0);
        const pnlTotal = marketValueTotal - investedTotal;
        
        setPortfolioSummary({ 
          holdingsCount: pricedHoldings.length, 
          investedTotal, 
          marketValueTotal, 
          pnlTotal, 
          pnlPercent: investedTotal > 0 ? (pnlTotal / investedTotal) * 100 : 0 
        });
      } else {
        setPortfolioSummary(null);
      }

      setRecentTransactions(
        historyRes.status === 'fulfilled' && Array.isArray(historyRes.value.data)
          ? historyRes.value.data.slice(0, 5)
          : []
      );
      setMarketMovers(
        moversRes.status === 'fulfilled' && moversRes.value.data
          ? moversRes.value.data
          : { gainers: [], losers: [] }
      );
    } catch (error) {
      console.error('Error loading overview:', error);
      setPortfolioSummary(null);
      setRecentTransactions([]);
      setMarketMovers({ gainers: [], losers: [] });
    }
  };

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const config = await getAuthConfig();
        const { data } = await axios.get(`${API_BASE}/api/users/profile`, config);
        setWalletBalance(data.walletBalance);
        const initialList = data.watchlist || [];
        
        // Concurrent watchlist price fetch
        const pricedList = await Promise.all(
          initialList.map(async (stock) => {
            try {
              const res = await axios.get(`${API_BASE}/api/stocks/${stock.symbol}`, config);
              return { ...stock, price: res.data.price, change: res.data.changePercent ?? res.data.change };
            } catch {
              return { ...stock, price: 0, change: 0 };
            }
          })
        );
        setWatchlist(pricedList);
      } catch (error) {
        console.error('Error loading dashboard user data:', error);
      }
    };
    loadDashboardData();
    loadDashboardOverview();
  }, []);

  useEffect(() => {
    const fetchRealPrice = async () => {
      try {
        const config = await getAuthConfig();
        const [priceRes, profileRes, metricsRes, newsRes] = await Promise.allSettled([
          axios.get(`${API_BASE}/api/stocks/${selectedSymbol}`, config),
          axios.get(`${API_BASE}/api/stocks/${selectedSymbol}/profile`, config),
          axios.get(`${API_BASE}/api/stocks/${selectedSymbol}/metrics`, config),
          axios.get(`${API_BASE}/api/stocks/${selectedSymbol}/news`, config),
        ]);

        if (priceRes.status === 'fulfilled' && priceRes.value.data?.price) {
          setCurrentPrice(priceRes.value.data.price);
          setPriceChange(priceRes.value.data.change ?? 0);
          setPercentChange(priceRes.value.data.changePercent ?? priceRes.value.data.change ?? 0);
        } else {
          setCurrentPrice(150.0);
          setPriceChange(0);
          setPercentChange(0);
        }

        setCompanyProfile(profileRes.status === 'fulfilled' ? (profileRes.value.data || null) : null);
        setCompanyMetrics(metricsRes.status === 'fulfilled' ? (metricsRes.value.data || null) : null);
        setLatestNews(
          newsRes.status === 'fulfilled' && Array.isArray(newsRes.value.data)
            ? newsRes.value.data[0]
            : null
        );
      } catch {
        setCurrentPrice(150.0);
        setCompanyProfile(null);
        setCompanyMetrics(null);
        setLatestNews(null);
      }
    };
    fetchRealPrice();
  }, [selectedSymbol]);

  const handleBuy = async (quantity) => {
    setLoading(true);
    try {
      const authConfig = await getAuthConfig();
      const config = { headers: { ...authConfig.headers, 'Content-Type': 'application/json' } };
      const { data } = await axios.post(
        `${API_BASE}/api/trade/buy`,
        { stockSymbol: selectedSymbol, quantity: Number(quantity) },
        config
      );
      toast.success(`Bought ${quantity} shares of ${selectedSymbol}`, { icon: '🚀', duration: 4000 });
      setWalletBalance((prev) => prev - data.order.totalAmount);
      loadDashboardOverview();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Trade Failed');
    } finally {
      setLoading(false);
    }
  };

  const marketCapStr = (() => {
    const val = companyMetrics?.metric?.marketCapitalization || companyProfile?.marketCapitalization;
    if (!val) return 'N/A';
    const n = Number(val);
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}T`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(2)}B`;
    return `$${n.toLocaleString()}M`;
  })();

  const peRatio = companyMetrics?.metric?.peNormalizedAnnual || companyMetrics?.metric?.peBasicExclExtraTTM || 'N/A';
  const high52 = companyMetrics?.metric?.['52WeekHigh'] ?? companyMetrics?.metric?.weekHigh52 ?? null;
  const low52  = companyMetrics?.metric?.['52WeekLow']  ?? companyMetrics?.metric?.weekLow52  ?? null;
  
  // Calculate relative position of current price in 52w range for the Bento grid bar
  let rangePercent = 0;
  if (high52 && low52 && high52 > low52) {
    rangePercent = ((currentPrice - low52) / (high52 - low52)) * 100;
    rangePercent = Math.max(0, Math.min(100, rangePercent));
  }

  return (
    <div className="dashboard-layout">
      {/* ── 1. LEFT RAIL (Watchlist & Market Movers) ── */}
      <aside className="dashboard-left-rail">
        <Watchlist
          watchlist={watchlist}
          setWatchlist={setWatchlist}
          selectedSymbol={selectedSymbol}
          setSelectedSymbol={setSelectedSymbol}
        />

        {/* Market Movers */}
        <div className="movers-rail-card">
          <div className="movers-rail-title">Market Movers</div>
          <div className="movers-columns">
            <div>
              <div className="movers-col-label green">Gainers</div>
              {marketMovers.gainers?.length ? (
                marketMovers.gainers.map((item) => (
                  <div key={item.symbol} className="mover-row">
                    <span className="mover-symbol">{item.symbol}</span>
                    <span className="green-text mover-percent">
                      +{item.percentChange.toFixed(2)}%
                    </span>
                  </div>
                ))
              ) : (
                <div className="empty-state small">No data</div>
              )}
            </div>
            <div>
              <div className="movers-col-label red">Losers</div>
              {marketMovers.losers?.length ? (
                marketMovers.losers.map((item) => (
                  <div key={item.symbol} className="mover-row">
                    <span className="mover-symbol">{item.symbol}</span>
                    <span className="red-text mover-percent">
                      {item.percentChange.toFixed(2)}%
                    </span>
                  </div>
                ))
              ) : (
                <div className="empty-state small">No data</div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* ── 2. CENTER MAIN (Chart & Bento Grid) ────── */}
      <main className="main-view bento-main">
        {/* Sticky Header */}
        <header className="stock-header-panel">
          <div className="stock-info">
            <div className="stock-info-top">
              <h1>{selectedSymbol}</h1>
              <MarketStatus />
            </div>
            <div className="stock-company-name">
              {watchlist.find((s) => s.symbol === selectedSymbol)?.name || companyProfile?.name || 'Loading company info...'}
            </div>
          </div>
          <div className="stock-price-right">
            <span className="current-price">${currentPrice.toFixed(2)}</span>
            <span className={priceChange >= 0 ? 'price-change green' : 'price-change red'}>
              {priceChange > 0 ? '+' : ''}{priceChange?.toFixed(2)} 
              ({percentChange > 0 ? '+' : ''}{Number(percentChange || 0).toFixed(2)}%)
            </span>
          </div>
        </header>

        {/* BENTO GRID */}
        <div className="dashboard-bento-grid">
          
          {/* Company metrics bento */}
          <div className="bento-card overview-card">
            <h3 className="bento-title">Overview</h3>
            <div className="bento-overview-content">
              <CompanyProfileCard profile={companyProfile} />
              
              <div className="bento-metrics-grid">
                <div className="bento-metric">
                  <span>Market Cap</span>
                  <strong>{marketCapStr}</strong>
                </div>
                <div className="bento-metric">
                  <span>P/E Ratio</span>
                  <strong>{peRatio !== 'N/A' ? Number(peRatio).toFixed(1) : 'N/A'}</strong>
                </div>
              </div>

              {/* 52W Range Progress Bar */}
              <div className="bento-range-widget">
                <div className="range-header">
                  <span>52W Range</span>
                </div>
                {high52 && low52 ? (
                  <>
                    <div className="range-bar-track">
                      <div className="range-bar-fill" style={{ width: `${rangePercent}%` }} />
                      <div className="range-bar-marker" style={{ left: `${rangePercent}%` }} />
                    </div>
                    <div className="range-labels">
                      <span className="low-val">${Number(low52).toFixed(2)}</span>
                      <span className="high-val">${Number(high52).toFixed(2)}</span>
                    </div>
                  </>
                ) : (
                  <div className="empty-state small">Data not available</div>
                )}
              </div>
            </div>
          </div>

          {/* Chart spans full width of bento */}
          <div className="bento-card chart-card">
            <StockChart
              selectedSymbol={selectedSymbol}
              currentPrice={currentPrice}
              timeframe={timeframe}
              setTimeframe={setTimeframe}
              apiBase={API_BASE}
            />
          </div>

          {/* News & Activity bento */}
          <div className="bento-card activity-news-card">
            <div className="bento-news-section">
              <h3 className="bento-title">Latest News</h3>
              {latestNews?.url ? (
                <a href={latestNews.url} target="_blank" rel="noopener noreferrer" className="bento-news-link">
                  <p className="bento-news-headline">{latestNews?.headline || 'No breaking news.'}</p>
                  <span className="bento-news-source">{latestNews?.source || 'News Source'}</span>
                </a>
              ) : (
                <p className="empty-state small">No recent announcements.</p>
              )}
            </div>

            <div className="bento-activity-section">
              <h3 className="bento-title">Recent Trades</h3>
              {recentTransactions.length > 0 ? (
                <div className="activity-list compact">
                  {recentTransactions.map((item) => (
                    <div key={item._id} className="activity-row">
                      <div className={`activity-badge-sm ${item.transactionType === 'BUY' ? 'buy' : 'sell'}`}>
                        {item.transactionType === 'BUY' ? 'B' : 'S'}
                      </div>
                      <div className="activity-details">
                        <span className="sym">{item.stockSymbol}</span>
                        <span className="qty">{item.quantity} shrs</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-state small">No activity found.</p>
              )}
            </div>
          </div>
          
        </div>
      </main>

      {/* ── 3. RIGHT RAIL (Orders & Portfolio Summary) ── */}
      <aside className="dashboard-right-rail">
        
        {/* Ordering Panel (Vertical layout via CSS) */}
        <div className="order-panel-wrapper">
          <TradePanel
            currentPrice={currentPrice}
            selectedSymbol={selectedSymbol}
            walletBalance={walletBalance}
            onBuy={handleBuy}
            loading={loading}
          />
        </div>

        {/* Portfolio Snapshot */}
        <div className="right-rail-portfolio">
          <h3 className="right-panel-title">Portfolio Snapshot</h3>
          {portfolioSummary ? (
            <div className="rr-portfolio-metrics">
              <div className="rr-metric">
                <span className="rr-label">Total Value</span>
                <span className="rr-val">${portfolioSummary.marketValueTotal.toFixed(2)}</span>
              </div>
              <div className="rr-metric">
                <span className="rr-label">Invested</span>
                <span className="rr-val">${portfolioSummary.investedTotal.toFixed(2)}</span>
              </div>
              <div className="rr-metric-large">
                <span className="rr-label">Unrealized P/L</span>
                <span className={`rr-large-val ${portfolioSummary.pnlTotal >= 0 ? 'green-text glow-green' : 'red-text glow-red'}`}>
                  {portfolioSummary.pnlTotal >= 0 ? '+' : ''}
                  ${Math.abs(portfolioSummary.pnlTotal).toFixed(2)}
                </span>
                <span className={`rr-pct ${portfolioSummary.pnlTotal >= 0 ? 'green-bg' : 'red-bg'}`}>
                  {portfolioSummary.pnlPercent >= 0 ? '+' : ''}
                  {Math.abs(portfolioSummary.pnlPercent).toFixed(2)}%
                </span>
              </div>
            </div>
          ) : (
            <div className="empty-state">No open positions.</div>
          )}
        </div>
        
      </aside>

    </div>
  );
};

export default TradePage;
