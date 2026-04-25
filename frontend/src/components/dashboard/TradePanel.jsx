import { useState } from 'react';

const TradePanel = ({ currentPrice, selectedSymbol, walletBalance, onBuy, loading }) => {
  const [quantity, setQuantity] = useState(10);
  const [tradeType, setTradeType] = useState('buy');

  const estimatedCost = quantity * currentPrice;
  const isSell = tradeType === 'sell';

  return (
    <div className="glass-panel action-panel">
      {/* Buying Power */}
      <div className="wallet-info">
        <span className="wallet-label">Buying Power</span>
        <span className="wallet-amount">
          ${walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </div>

      {/* Buy / Sell Toggle */}
      <div className="trade-type-toggle">
        <button
          className={`trade-tab buy-tab ${!isSell ? 'active' : ''}`}
          onClick={() => setTradeType('buy')}
        >
          Buy
        </button>
        <button
          className={`trade-tab sell-tab ${isSell ? 'active' : ''}`}
          onClick={() => setTradeType('sell')}
        >
          Sell
        </button>
      </div>

      {/* Inputs */}
      <div className="trade-inputs">
        <div className="input-group">
          <label>Shares</label>
          <input
            type="number"
            value={quantity}
            min="1"
            onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
          />
        </div>
        <div className="input-group">
          <label>Est. {isSell ? 'Proceeds' : 'Cost'}</label>
          <div className="cost-display">
            ${estimatedCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* Action Button */}
      <div className="trade-action-area">
        <button
          className={`buy-btn${isSell ? ' sell-mode' : ''}`}
          onClick={() => onBuy(quantity)}
          disabled={loading}
          style={{ opacity: loading ? 0.65 : 1 }}
        >
          {loading ? 'Processing...' : `${isSell ? 'Sell' : 'Buy'} ${selectedSymbol}`}
        </button>
      </div>
    </div>
  );
};

export default TradePanel;