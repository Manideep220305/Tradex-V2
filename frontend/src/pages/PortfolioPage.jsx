import { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import toast from 'react-hot-toast';
import MarketStatus from '../components/dashboard/MarketStatus';
import './PortfolioPage.css';

const formatCurrency = (value) =>
  `$${Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getPerformanceClass = (value) => (Number(value || 0) >= 0 ? 'text-green' : 'text-red');

const PortfolioRow = ({ stock, onSell, isSelling }) => {
  const [qty, setQty] = useState('');

  const handleSellClick = () => {
    const amount = parseInt(qty, 10);

    if (!amount || amount <= 0) {
      return toast.error('Enter a valid amount');
    }

    if (amount > stock.quantity) {
      return toast.error(`You only have ${stock.quantity} shares`);
    }

    onSell(stock.stockSymbol, amount);
    setQty('');
  };

  return (
    <tr>
      <td className="stock-symbol-cell">
        <div className="stock-symbol">{stock.stockSymbol}</div>
        <div className="stock-status-row">
          <span className={`quote-status ${stock.quoteStatus === 'live' ? 'status-live' : 'status-stale'}`}>
            {stock.quoteStatus === 'live' ? 'Live quote' : 'Quote unavailable'}
          </span>
        </div>
      </td>
      <td className="stock-qty">{stock.quantity}</td>
      <td className="stock-price">{formatCurrency(stock.averagePrice)}</td>
      <td className={stock.quoteStatus === 'live' ? getPerformanceClass(stock.profit) : 'text-muted'}>
        {stock.quoteStatus === 'live' ? formatCurrency(stock.currentPrice) : 'Unavailable'}
      </td>
      <td style={{ fontWeight: 600 }}>{stock.quoteStatus === 'live' ? formatCurrency(stock.currentValue) : '--'}</td>
      <td>
        {stock.quoteStatus === 'live' ? (
          <span className={`stock-pl ${stock.profit >= 0 ? 'bg-green-dim' : 'bg-red-dim'}`}>
            {stock.profit >= 0 ? '+' : ''}
            {stock.profit.toFixed(2)} ({stock.profitPercent.toFixed(2)}%)
          </span>
        ) : (
          <span className="stock-pl bg-neutral-dim">Waiting for quote</span>
        )}
      </td>
      <td style={{ textAlign: 'right' }}>
        <div className="action-group">
          <input
            type="number"
            className="sell-input"
            placeholder="Qty"
            value={qty}
            min="1"
            disabled={isSelling}
            onChange={(e) => setQty(e.target.value)}
          />
          <button className="sell-btn" disabled={isSelling} onClick={handleSellClick}>
            {isSelling ? 'SELLING...' : 'SELL'}
          </button>
        </div>
      </td>
    </tr>
  );
};

const PortfolioInsightCard = ({ label, value, sub, tone = '' }) => (
  <div className="summary-card summary-card-wide">
    <div className="summary-label">{label}</div>
    <div className={`summary-value ${tone}`}>{value}</div>
    {sub ? <div className="summary-sub">{sub}</div> : null}
  </div>
);

const PortfolioPage = () => {
  const API_BASE = import.meta.env.VITE_API_URL;
  const { getToken } = useAuth();
  const [portfolio, setPortfolio] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totals, setTotals] = useState({
    invested: 0,
    current: 0,
    profit: 0,
    exposure: 0,
    totalEquity: 0,
  });
  const [balance, setBalance] = useState(0);
  const [sellingSymbol, setSellingSymbol] = useState('');
  const [insights, setInsights] = useState({
    topWinner: null,
    topLoser: null,
    largestHolding: null,
  });

  const getAuthConfig = async () => {
    const token = await getToken();

    if (!token) {
      throw new Error('Not authenticated');
    }

    return { headers: { Authorization: `Bearer ${token}` } };
  };

  const buildPortfolioAnalytics = (rows, walletBalance) => {
    const invested = rows.reduce((sum, row) => sum + (row.investedValue || 0), 0);
    const current = rows.reduce((sum, row) => sum + (row.currentValue || 0), 0);
    const profit = current - invested;
    const totalEquity = walletBalance + current;
    const exposure = totalEquity > 0 ? (current / totalEquity) * 100 : 0;
    const liveRows = rows.filter((row) => row.quoteStatus === 'live');
    const sortedByProfit = [...liveRows].sort((a, b) => b.profitPercent - a.profitPercent);
    const sortedByValue = [...rows].sort((a, b) => (b.currentValue || b.investedValue) - (a.currentValue || a.investedValue));

    setTotals({
      invested,
      current,
      profit,
      exposure,
      totalEquity,
    });

    setInsights({
      topWinner: sortedByProfit[0] || null,
      topLoser: sortedByProfit.length > 1 ? sortedByProfit[sortedByProfit.length - 1] : null,
      largestHolding: sortedByValue[0] || null,
    });
  };

  const fetchPortfolioData = async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }

    try {
      const config = await getAuthConfig();
      const [{ data: holdings }, userRes] = await Promise.all([
        axios.get(`${API_BASE}/api/trade/portfolio`, config),
        axios.get(`${API_BASE}/api/users/profile`, config),
      ]);

      const walletBalance = Number(userRes.data.walletBalance || 0);
      setBalance(walletBalance);

      const enrichedData = await Promise.all(
        holdings.map(async (item) => {
          const investedValue = Number(item.averagePrice) * Number(item.quantity);

          try {
            const res = await axios.get(`${API_BASE}/api/stocks/${item.stockSymbol}`, config);
            const currentPrice = Number(res.data?.price || 0);
            const currentValue = currentPrice * Number(item.quantity);
            const profit = currentValue - investedValue;
            const profitPercent = investedValue > 0 ? (profit / investedValue) * 100 : 0;

            return {
              ...item,
              averagePrice: Number(item.averagePrice),
              currentPrice,
              currentValue,
              investedValue,
              profit,
              profitPercent,
              quoteStatus: 'live',
            };
          } catch {
            return {
              ...item,
              averagePrice: Number(item.averagePrice),
              currentPrice: null,
              currentValue: 0,
              investedValue,
              profit: 0,
              profitPercent: 0,
              quoteStatus: 'unavailable',
            };
          }
        })
      );

      setPortfolio(enrichedData);
      buildPortfolioAnalytics(enrichedData, walletBalance);
    } catch (error) {
      console.error('Portfolio Load Error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPortfolioData();
    const interval = setInterval(() => fetchPortfolioData({ silent: true }), 15000);
    return () => clearInterval(interval);
  }, []);

  const handleSell = async (symbol, quantityToSell) => {
    setSellingSymbol(symbol);

    try {
      const config = await getAuthConfig();

      await axios.post(
        `${API_BASE}/api/trade/sell`,
        {
          stockSymbol: symbol,
          quantity: parseInt(quantityToSell, 10),
        },
        config
      );

      toast.success(`Sold ${quantityToSell} shares of ${symbol}`, {
        style: { background: '#1a1a1a', color: '#fff', border: '1px solid #00E676' },
        duration: 3000,
      });

      await fetchPortfolioData({ silent: true });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not sell stock', {
        style: { background: '#1a1a1a', color: '#fff', border: '1px solid #FF5252' },
      });
    } finally {
      setSellingSymbol('');
    }
  };

  return (
    <div className="portfolio-container">
      <header className="portfolio-header">
        <div className="header-left">
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <h1 style={{ margin: 0, lineHeight: '1' }}>My Portfolio</h1>
            <MarketStatus />
          </div>
          <p>Track open positions, capital exposure, and the strongest or weakest parts of your book.</p>
        </div>

        <div className="portfolio-header-cards">
          <PortfolioInsightCard
            label="Buying Power"
            value={formatCurrency(balance)}
            sub="Available cash"
          />
          <PortfolioInsightCard
            label="Total Equity"
            value={formatCurrency(totals.totalEquity)}
            sub={`Invested ${formatCurrency(totals.current)}`}
          />
          <PortfolioInsightCard
            label="Unrealized P/L"
            value={`${totals.profit >= 0 ? '+' : ''}${formatCurrency(totals.profit)}`}
            sub={`${totals.exposure.toFixed(1)}% of equity deployed`}
            tone={getPerformanceClass(totals.profit)}
          />
        </div>
      </header>

      <section className="portfolio-insights-grid">
        <PortfolioInsightCard
          label="Invested Capital"
          value={formatCurrency(totals.invested)}
          sub="Cost basis across all open positions"
        />
        <PortfolioInsightCard
          label="Largest Holding"
          value={insights.largestHolding?.stockSymbol || 'No holdings'}
          sub={
            insights.largestHolding
              ? `${formatCurrency(insights.largestHolding.currentValue || insights.largestHolding.investedValue)} position value`
              : 'Nothing deployed yet'
          }
        />
        <PortfolioInsightCard
          label="Best Performer"
          value={insights.topWinner?.stockSymbol || 'No live quote'}
          sub={
            insights.topWinner
              ? `${insights.topWinner.profitPercent >= 0 ? '+' : ''}${insights.topWinner.profitPercent.toFixed(2)}% on open position`
              : 'Waiting for quote data'
          }
          tone={insights.topWinner ? getPerformanceClass(insights.topWinner.profitPercent) : ''}
        />
        <PortfolioInsightCard
          label="Weakest Performer"
          value={insights.topLoser?.stockSymbol || 'No comparison yet'}
          sub={
            insights.topLoser
              ? `${insights.topLoser.profitPercent >= 0 ? '+' : ''}${insights.topLoser.profitPercent.toFixed(2)}% on open position`
              : 'Need at least two live holdings'
          }
          tone={insights.topLoser ? getPerformanceClass(insights.topLoser.profitPercent) : ''}
        />
      </section>

      {loading ? (
        <div className="portfolio-loading">Loading portfolio analytics...</div>
      ) : (
        <div className="table-panel">
          <div className="table-scroll">
            <table className="portfolio-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Qty</th>
                  <th>Avg. Price</th>
                  <th>LTP</th>
                  <th>Current Value</th>
                  <th>P&amp;L</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {portfolio.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="portfolio-empty">
                      No stocks in portfolio.
                    </td>
                  </tr>
                ) : (
                  portfolio.map((stock) => (
                    <PortfolioRow
                      key={stock.stockSymbol}
                      stock={stock}
                      onSell={handleSell}
                      isSelling={sellingSymbol === stock.stockSymbol}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default PortfolioPage;
