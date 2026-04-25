import { useState, useEffect } from 'react';

const MarketStatus = () => {
  const getStatus = () => {
    const now = new Date();
    const options = { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hour12: false, weekday: 'long' };
    const formatter = new Intl.DateTimeFormat([], options);
    const parts = formatter.formatToParts(now);
    const getPart = (type) => parts.find(p => p.type === type).value;

    const day = getPart('weekday');
    const hour = parseInt(getPart('hour'));
    const minute = parseInt(getPart('minute'));
    const timeInMinutes = hour * 60 + minute;
    const isWeekend = day === 'Saturday' || day === 'Sunday';

    if (isWeekend || timeInMinutes < 570 || timeInMinutes >= 960) {
      return { text: 'Closed', open: false };
    }
    return { text: 'Open', open: true };
  };

  const [status, setStatus] = useState(getStatus());

  useEffect(() => {
    const interval = setInterval(() => setStatus(getStatus()), 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className={`market-status-pill ${status.open ? 'open' : 'closed'}`}>
      <span className="status-dot" />
      {status.text}
    </div>
  );
};

export default MarketStatus;