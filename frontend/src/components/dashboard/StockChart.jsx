import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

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
    if (!currentPrice || !selectedSymbol) return;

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
        const close = Array.isArray(res.data?.c) ? res.data.c : [];

        if (times.length === 0 || close.length === 0 || times.length !== close.length || res.data?.s === 'no_data') {
          setNoData(true);
          setChartData([]);
          return;
        }

        const data = times.map((ts, idx) => {
          const date = new Date(ts * 1000);
          const label = timeframe === '1D'
            ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : date.toLocaleDateString([], { month: 'short', day: 'numeric' });

          return {
            time: label,
            price: Number(close[idx]),
          };
        });

        setChartData(data);
      } catch (error) {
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
             <button key={tf} className={timeframe === tf ? 'tf-btn active' : 'tf-btn'} onClick={() => setTimeframe(tf)}>{tf}</button>
          ))}
        </div>
      </div>
      <div style={{ width: '100%', height: '350px' }}> 
        {isLoading ? (
          <div style={{ color: '#888', textAlign: 'center', paddingTop: '140px' }}>Loading chart...</div>
        ) : noData ? (
          <div style={{ color: '#888', textAlign: 'center', paddingTop: '140px' }}>No data available</div>
        ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00E676" stopOpacity={0.2}/>
                <stop offset="95%" stopColor="#00E676" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{fill: '#666', fontSize: 11}} minTickGap={30} />
            <YAxis domain={['auto', 'auto']} axisLine={false} tickLine={false} tick={{fill: '#666', fontSize: 12}} width={50} />
            <Tooltip contentStyle={{ backgroundColor: '#111', border: '1px solid #333' }} itemStyle={{ color: '#00E676' }} />
            <Area type="monotone" dataKey="price" stroke="#00E676" strokeWidth={3} fillOpacity={1} fill="url(#colorPrice)" />
          </AreaChart>
        </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default StockChart;
