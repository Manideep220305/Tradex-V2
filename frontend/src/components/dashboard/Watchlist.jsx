import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import toast from 'react-hot-toast';

const Watchlist = ({ watchlist, setWatchlist, selectedSymbol, setSelectedSymbol }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const API_BASE = import.meta.env.VITE_API_URL;
  const { getToken } = useAuth();

  const getAuthConfig = async () => {
    const token = await getToken();
    if (!token) throw new Error('Not authenticated');
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  // Live Search — 350ms debounce
  useEffect(() => {
    const timer = setTimeout(async () => {
      const normalizedQuery = searchQuery.trim();

      if (!normalizedQuery) {
        setSearchResults([]);
        setIsSearching(false);
        return;
      }
      setIsSearching(true);
      try {
        const config = await getAuthConfig();
        const res = await axios.get(`${API_BASE}/api/stocks/search?q=${encodeURIComponent(normalizedQuery)}`, config);
        if (res.data?.result) {
          const filtered = res.data.result.filter(item => !item.symbol.includes('.'));
          setSearchResults(filtered.slice(0, 6));
        } else {
          setSearchResults([]);
        }
      } catch (err) {
        console.error('Search error:', err);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleAddStock = async (result) => {
    if (watchlist.some(s => s.symbol === result.symbol)) {
      setSelectedSymbol(result.symbol);
      setSearchQuery('');
      setSearchResults([]);
      return;
    }
    try {
      const config = await getAuthConfig();
      await axios.post(`${API_BASE}/api/users/watchlist`, {
        symbol: result.symbol,
        name: result.description || result.symbol,
      }, config);

      const res = await axios.get(`${API_BASE}/api/stocks/${result.symbol}`, config);
      const newStock = {
        symbol: result.symbol,
        name: result.description || result.symbol,
        price: res.data.price || 0,
        change: res.data.changePercent ?? res.data.change ?? 0,
      };
      setWatchlist(prev => [newStock, ...prev]);
      setSelectedSymbol(result.symbol);
      setSearchQuery('');
      setSearchResults([]);
      toast.success(`Added ${result.symbol} to watchlist`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add stock');
    }
  };

  const handleRemoveStock = async (e, symbolToRemove) => {
    e.stopPropagation();
    try {
      const config = await getAuthConfig();
      await axios.delete(`${API_BASE}/api/users/watchlist/${symbolToRemove}`, config);
      setWatchlist(prev => prev.filter(stock => stock.symbol !== symbolToRemove));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove stock');
    }
  };

  return (
    <aside className="watchlist-sidebar">
      <div className="sidebar-header">
        <h3>Watchlist</h3>
        <div className="mini-search">
          <input
            type="text"
            placeholder="Search stocks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="stock-list">
        {searchQuery ? (
          isSearching ? (
            <div className="search-status">Searching...</div>
          ) : searchResults.length > 0 ? (
            searchResults.map((result) => {
              const isInWatchlist = watchlist.some((stock) => stock.symbol === result.symbol);

              return (
                <div
                  key={result.symbol}
                  className={`watchlist-item search-result-item ${isInWatchlist ? 'in-watchlist' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleAddStock(result)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleAddStock(result);
                    }
                  }}
                  title={isInWatchlist ? `Open ${result.symbol}` : `Add ${result.symbol} to watchlist`}
                >
                  <div className="item-left">
                    <span className="item-symbol">{result.symbol}</span>
                    <span className="item-name search-result-name">{result.description || result.symbol}</span>
                  </div>
                  <span className="add-label">{isInWatchlist ? 'VIEW' : '+ ADD'}</span>
                </div>
              );
            })
          ) : (
            <div className="search-status">No results for "{searchQuery}"</div>
          )
        ) : (
          watchlist.map((stock) => (
            <div
              key={stock.symbol}
              className={`watchlist-item ${selectedSymbol === stock.symbol ? 'active' : ''}`}
              onClick={() => setSelectedSymbol(stock.symbol)}
            >
              <div className="item-left">
                <span className="item-symbol">{stock.symbol}</span>
                <span className="item-name">{stock.name}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ textAlign: 'right' }}>
                  <span className="item-price">
                    {stock.price > 0 ? `$${stock.price.toFixed(2)}` : '—'}
                  </span>
                  <span style={{
                    fontSize: '0.72rem',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 600,
                    display: 'block',
                    color: (stock.change || 0) >= 0 ? 'var(--accent-green)' : 'var(--accent-red)',
                  }}>
                    {(stock.change || 0) > 0 ? '+' : ''}{(stock.change || 0).toFixed(2)}%
                  </span>
                </div>
                <button
                  className="delete-btn"
                  onClick={(e) => handleRemoveStock(e, stock.symbol)}
                  title="Remove"
                >
                  {/* Inline SVG X icon — matches Lucide style */}
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};

export default Watchlist;
