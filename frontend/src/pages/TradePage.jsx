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
  const API_BASE = import.meta.env.VITE_API_URL || 'https://tradex-ts78.onrender.com';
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
    if (!token) {
      throw new Error('Not authenticated');
    }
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
        const pricedHoldings = await Promise.all(
          holdings.map(async (holding) => {
            try {
              const quoteRes = await axios.get(`${API_BASE}/api/stocks/${holding.stockSymbol}`, config);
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
                pnlPercent: invested > 0 ? (pnl / invested) * 100 : 0,
              };
            } catch {
              const invested = Number(holding.quantity) * Number(holding.averagePrice);
              return {
                ...holding,
                currentPrice: 0,
                invested,
                marketValue: 0,
                pnl: 0,
                pnlPercent: 0,
              };
            }
          })
        );

        const investedTotal = pricedHoldings.reduce((sum, item) => sum + item.invested, 0);
        const marketValueTotal = pricedHoldings.reduce((sum, item) => sum + item.marketValue, 0);
        const pnlTotal = marketValueTotal - investedTotal;

        setPortfolioSummary({
          holdingsCount: pricedHoldings.length,
          investedTotal,
          marketValueTotal,
          pnlTotal,
          pnlPercent: investedTotal > 0 ? (pnlTotal / investedTotal) * 100 : 0,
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

  // 1. Initial Load
  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const config = await getAuthConfig();
        const { data } = await axios.get(`${API_BASE}/api/users/profile`, config);
        setWalletBalance(data.walletBalance);

        const initialList = data.watchlist || [];
        const pricedList = await Promise.all(
          initialList.map(async (stock) => {
            try {
              const res = await axios.get(`${API_BASE}/api/stocks/${stock.symbol}`, config);
              return { ...stock, price: res.data.price, change: res.data.change };
            } catch {
              return { ...stock, price: 0, change: 0 };
            }
          })
        );
        setWatchlist(pricedList);
      } catch (error) {
        console.error('Error loading dashboard:', error);
      }
    };

    loadDashboardData();
    loadDashboardOverview();
  }, []);

  // 2. Fetch Selected Stock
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

        if (priceRes.status === 'fulfilled' && priceRes.value.data && priceRes.value.data.price) {
          setCurrentPrice(priceRes.value.data.price);
          setPriceChange(priceRes.value.data.change);
          setPercentChange(priceRes.value.data.change);
        } else {
          setCurrentPrice(150.0);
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

  // 3. Handle Buy
  const handleBuy = async (quantity) => {
    setLoading(true);

    try {
      const authConfig = await getAuthConfig();
      const config = {
        headers: { ...authConfig.headers, 'Content-Type': 'application/json' },
      };

      const { data } = await axios.post(
        `${API_BASE}/api/trade/buy`,
        { stockSymbol: selectedSymbol, quantity: Number(quantity) },
        config
      );

      toast.success(`Bought ${quantity} shares of ${selectedSymbol}!`, {
        icon: '🚀',
        duration: 4000,
        style: {
          background: '#1a1a1a',
          color: '#fff',
          border: '1px solid #00E676',
        },
      });

      setWalletBalance((prev) => prev - data.order.totalAmount);
      loadDashboardOverview();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Trade Failed', {
        style: {
          background: '#1a1a1a',
          color: '#fff',
          border: '1px solid #FF5252',
        },
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <div className="dashboard-left-rail">
        <Watchlist
          watchlist={watchlist}
          setWatchlist={setWatchlist}
          selectedSymbol={selectedSymbol}
          setSelectedSymbol={setSelectedSymbol}
        />

        <section className="glass-panel movers-rail-card">
          <div className="insight-title">Market Movers</div>
          <div className="movers-columns">
            <div>
              <div className="mini-card-label">Top Gainers</div>
              {marketMovers.gainers?.length ? (
                marketMovers.gainers.map((item) => (
                  <div key={item.symbol} className="mover-row">
                    <span>{item.symbol}</span>
                    <span className="green-text">+{item.percentChange.toFixed(2)}%</span>
                  </div>
                ))
              ) : (
                <div className="empty-state small">No data</div>
              )}
            </div>
            <div>
              <div className="mini-card-label">Top Losers</div>
              {marketMovers.losers?.length ? (
                marketMovers.losers.map((item) => (
                  <div key={item.symbol} className="mover-row">
                    <span>{item.symbol}</span>
                    <span className="red-text">{item.percentChange.toFixed(2)}%</span>
                  </div>
                ))
              ) : (
                <div className="empty-state small">No data</div>
              )}
            </div>
          </div>
        </section>
      </div>

      <main className="main-view">
        <div className="glass-panel stock-header-panel">
          <div className="stock-info">
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, lineHeight: '1' }}>{selectedSymbol}</h1>
              <MarketStatus />
            </div>
            <span style={{ color: '#888', fontSize: '1rem', marginTop: '5px', display: 'block' }}>
              {watchlist.find((s) => s.symbol === selectedSymbol)?.name || companyProfile?.name || 'MARKET'}
            </span>
          </div>

          <div className="stock-price-right">
            <span className="current-price">${currentPrice.toFixed(2)}</span>
            <span className={priceChange >= 0 ? 'price-change green' : 'price-change red'}>
              {priceChange > 0 ? '+' : ''}
              {priceChange?.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="glass-panel company-overview-panel">
          <CompanyProfileCard profile={companyProfile} />
          <div className="dashboard-sidecards">
            <div className="dashboard-mini-card">
              <div className="mini-card-label">Market cap</div>
              <div className="mini-card-value">
                {companyMetrics?.metric?.marketCapitalization
                  ? `$${Number(companyMetrics.metric.marketCapitalization).toLocaleString()}M`
                  : companyProfile?.marketCapitalization
                    ? `$${Number(companyProfile.marketCapitalization).toLocaleString()}M`
                    : 'N/A'}
              </div>
            </div>
            <div className="dashboard-mini-card">
              <div className="mini-card-label">P/E ratio</div>
              <div className="mini-card-value">
                {companyMetrics?.metric?.peNormalizedAnnual || companyMetrics?.metric?.peBasicExclExtraTTM || 'N/A'}
              </div>
            </div>
            <div className="dashboard-mini-card news-card">
              <div className="mini-card-label">Latest news</div>
              <div className="mini-card-value news-title">
                {latestNews?.headline || 'No recent headline available'}
              </div>
              {latestNews?.source ? <div className="mini-card-subtle">{latestNews.source}</div> : null}
            </div>
          </div>
        </div>

        <StockChart
          selectedSymbol={selectedSymbol}
          currentPrice={currentPrice}
          timeframe={timeframe}
          setTimeframe={setTimeframe}
          apiBase={API_BASE}
        />

        <TradePanel
          currentPrice={currentPrice}
          selectedSymbol={selectedSymbol}
          walletBalance={walletBalance}
          onBuy={handleBuy}
          loading={loading}
        />

        <div className="dashboard-insight-grid below-trade">
          <section className="glass-panel insight-card summary-card">
            <div className="insight-title">Portfolio Summary</div>
            {portfolioSummary ? (
              <div className="summary-metrics">
                <div>
                  <div className="mini-card-label">Holdings</div>
                  <div className="mini-card-value">{portfolioSummary.holdingsCount}</div>
                </div>
                <div>
                  <div className="mini-card-label">Invested</div>
                  <div className="mini-card-value">${portfolioSummary.investedTotal.toFixed(2)}</div>
                </div>
                <div>
                  <div className="mini-card-label">Market value</div>
                  <div className="mini-card-value">${portfolioSummary.marketValueTotal.toFixed(2)}</div>
                </div>
                <div>
                  <div className="mini-card-label">Unrealized P/L</div>
                  <div className={`mini-card-value ${portfolioSummary.pnlTotal >= 0 ? 'green-text' : 'red-text'}`}>
                    {portfolioSummary.pnlTotal >= 0 ? '+' : ''}
                    {portfolioSummary.pnlTotal.toFixed(2)}
                    <span className="mini-card-subtle">
                      {' '}
                      ({portfolioSummary.pnlPercent >= 0 ? '+' : ''}
                      {portfolioSummary.pnlPercent.toFixed(2)}%)
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="empty-state">No open positions yet.</div>
            )}
          </section>

          <section className="glass-panel insight-card activity-card">
            <div className="insight-title">Recent Activity</div>
            {recentTransactions.length > 0 ? (
              <div className="activity-list">
                {recentTransactions.map((item) => (
                  <div key={item._id} className="activity-row">
                    <div>
                      <div className="activity-main">
                        {item.transactionType} {item.stockSymbol}
                      </div>
                      <div className="activity-sub">
                        {item.quantity} shares @ ${Number(item.price || 0).toFixed(2)}
                      </div>
                    </div>
                    <div className={item.transactionType === 'BUY' ? 'green-text' : 'red-text'}>
                      ${Number(item.totalAmount || 0).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">No recent trades yet.</div>
            )}
          </section>

          <section className="glass-panel insight-card movers-card">
            <div className="insight-title">Selected Stock Snapshot</div>
            <div className="summary-metrics snapshot-grid">
              <div>
                <div className="mini-card-label">Current price</div>
                <div className="mini-card-value">${currentPrice.toFixed(2)}</div>
              </div>
              <div>
                <div className="mini-card-label">Day move</div>
                <div className={`mini-card-value ${priceChange >= 0 ? 'green-text' : 'red-text'}`}>
                  {priceChange > 0 ? '+' : ''}{Number(priceChange || 0).toFixed(2)}
                </div>
              </div>
              <div>
                <div className="mini-card-label">Day %</div>
                <div className={`mini-card-value ${percentChange >= 0 ? 'green-text' : 'red-text'}`}>
                  {percentChange > 0 ? '+' : ''}{Number(percentChange || 0).toFixed(2)}%
                </div>
              </div>
              <div>
                <div className="mini-card-label">Status</div>
                <div className="mini-card-value">{selectedSymbol}</div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default TradePage;
