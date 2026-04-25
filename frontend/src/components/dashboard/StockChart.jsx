import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const formatXAxisLabel = (date, timeframe) => {
  if (timeframe === '1D') {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  if (timeframe === '1W') {
    return date.toLocaleDateString([], { weekday: 'short', hour: '2-digit' });
  }

  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const CandlestickShape = ({ x, y, width, height, payload }) => {
  const high = Number(payload?.high);
  const low = Number(payload?.low);
  const open = Number(payload?.open);
  const close = Number(payload?.close);

  if (![high, low, open, close, x, y, width, height].every(Number.isFinite)) {
    return null;
  }

  const candleWidth = Math.max(Math.min(width * 0.55, 14), 4);
  const bodyX = x + (width - candleWidth) / 2;
  const wickX = x + width / 2;
  const priceRange = Math.max(high - low, 0.0001);
  const pixelsPerUnit = height / priceRange;
  const bodyTopValue = Math.max(open, close);
  const bodyBottomValue = Math.min(open, close);
  const bodyY = y + (high - bodyTopValue) * pixelsPerUnit;
  const rawBodyHeight = (bodyTopValue - bodyBottomValue) * pixelsPerUnit;
  const bodyHeight = Math.max(rawBodyHeight, 2);
  const bodyColor = close >= open ? '#00E676' : '#FF5252';
  const bodyFill = close >= open ? 'rgba(0, 230, 118, 0.22)' : 'rgba(255, 82, 82, 0.22)';

  return (
    <g>
      <line
        x1={wickX}
        y1={y}
        x2={wickX}
        y2={y + height}
        stroke={bodyColor}
        strokeWidth={1.35}
        strokeLinecap="round"
        opacity={0.95}
      />
      <Rectangle
        x={bodyX}
        y={bodyY}
        width={candleWidth}
        height={bodyHeight}
        fill={bodyFill}
        stroke={bodyColor}
        strokeWidth={1.2}
        radius={bodyHeight > 6 ? 3 : 1}
      />
    </g>
  );
};

const CandleTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) {
    return null;
  }

  const point = payload[0]?.payload;
  if (!point) {
    return null;
  }

  return (
    <div
      style={{
        background: 'rgba(10, 12, 16, 0.96)',
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: '14px',
        padding: '12px 14px',
        boxShadow: '0 18px 45px rgba(0,0,0,0.35)',
      }}
    >
      <div style={{ color: '#fff', fontWeight: 700, marginBottom: '8px' }}>{label}</div>
      <div style={{ color: '#9ea3ad', fontSize: '0.85rem', lineHeight: 1.7 }}>
        <div>Open: ${point.open.toFixed(2)}</div>
        <div>High: ${point.high.toFixed(2)}</div>
        <div>Low: ${point.low.toFixed(2)}</div>
        <div>Close: ${point.close.toFixed(2)}</div>
        <div>Volume: {Number(point.volume || 0).toLocaleString()}</div>
      </div>
    </div>
  );
};

const StockChart = ({ selectedSymbol, currentPrice, timeframe, setTimeframe, apiBase }) => {
  const [chartData, setChartData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [noData, setNoData] = useState(false);
  const { getToken } = useAuth();

  const getAuthConfig = async () => {
    const token = await getToken();

    if (!token) {
      throw new Error('Not authenticated');
    }

    return { headers: { Authorization: `Bearer ${token}` } };
  };

  useEffect(() => {
    if (!currentPrice || !selectedSymbol) {
      return;
    }

    const fetchCandles = async () => {
      setIsLoading(true);
      setNoData(false);

      try {
        const config = await getAuthConfig();
        const res = await axios.get(
          `${apiBase}/api/stocks/${selectedSymbol}/candle?timeframe=${timeframe}`,
          config
        );

        const times = Array.isArray(res.data?.t) ? res.data.t : [];
        const opens = Array.isArray(res.data?.o) ? res.data.o : [];
        const highs = Array.isArray(res.data?.h) ? res.data.h : [];
        const lows = Array.isArray(res.data?.l) ? res.data.l : [];
        const closes = Array.isArray(res.data?.c) ? res.data.c : [];
        const volumes = Array.isArray(res.data?.v) ? res.data.v : [];

        const arraysMatch = [opens, highs, lows, closes].every((arr) => arr.length === times.length);
        if (!times.length || !arraysMatch || res.data?.s === 'no_data') {
          setNoData(true);
          setChartData([]);
          return;
        }

        const data = times.map((ts, idx) => {
          const date = new Date(ts * 1000);
          const open = Number(opens[idx]);
          const high = Number(highs[idx]);
          const low = Number(lows[idx]);
          const close = Number(closes[idx]);
          const volume = Number(volumes[idx] || 0);

          return {
            time: formatXAxisLabel(date, timeframe),
            tooltipTime: date.toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: timeframe === '1D' || timeframe === '1W' ? '2-digit' : undefined,
              minute: timeframe === '1D' || timeframe === '1W' ? '2-digit' : undefined,
            }),
            open,
            high,
            low,
            close,
            volume,
            priceRange: [low, high],
            isBullish: close >= open,
          };
        });

        setChartData(data);
      } catch {
        setNoData(true);
        setChartData([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCandles();
  }, [selectedSymbol, currentPrice, timeframe, apiBase]);

  return (
    <div className="glass-panel chart-panel">
      <div className="chart-header">
        <h4 className="panel-title">Price Performance</h4>
        <div className="timeframe-selector">
          {['1D', '1W', '1M', 'YTD'].map((tf) => (
            <button key={tf} className={timeframe === tf ? 'tf-btn active' : 'tf-btn'} onClick={() => setTimeframe(tf)}>
              {tf}
            </button>
          ))}
        </div>
      </div>

      <div style={{ width: '100%', height: '390px' }}>
        {isLoading ? (
          <div className="chart-loading">Loading chart</div>
        ) : noData ? (
          <div className="chart-nodata">No chart data available for this period</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 12, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="time"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#68707d', fontSize: 11 }}
                minTickGap={28}
              />
              <YAxis
                yAxisId="price"
                orientation="right"
                domain={['dataMin', 'dataMax']}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#68707d', fontSize: 12 }}
                tickFormatter={(value) => `$${Number(value).toFixed(0)}`}
                width={60}
              />
              <Tooltip content={<CandleTooltip />} labelFormatter={(_label, payload) => payload?.[0]?.payload?.tooltipTime || _label} />
              <ReferenceLine
                yAxisId="price"
                y={currentPrice}
                stroke="rgba(255,255,255,0.18)"
                strokeDasharray="4 4"
              />
              <Bar
                yAxisId="price"
                dataKey="priceRange"
                shape={<CandlestickShape />}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default StockChart;
