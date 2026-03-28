const WebSocket = require('ws');

const FINNHUB_WS_URL = 'wss://ws.finnhub.io';
const MAX_SYMBOLS_PER_CLIENT = 20;

const normalizeSymbol = (symbol) => (symbol || '').trim().toUpperCase();

const createFinnhubWsRelay = ({ server, path = '/ws' }) => {
  const token = process.env.FINNHUB_API_KEY;
  if (!token) {
    console.warn('Finnhub WS relay disabled: FINNHUB_API_KEY is missing');
    return null;
  }

  const wss = new WebSocket.Server({ noServer: true });

  const clientSymbols = new Map();
  const symbolClients = new Map();

  let finnhubWs = null;
  let reconnectDelayMs = 1000;
  let reconnectTimer = null;

  const sendToFinnhub = (payload) => {
    if (finnhubWs && finnhubWs.readyState === WebSocket.OPEN) {
      finnhubWs.send(JSON.stringify(payload));
    }
  };

  const subscribeSymbol = (symbol) => {
    sendToFinnhub({ type: 'subscribe', symbol });
  };

  const unsubscribeSymbol = (symbol) => {
    sendToFinnhub({ type: 'unsubscribe', symbol });
  };

  const syncAllSymbols = () => {
    if (!finnhubWs || finnhubWs.readyState !== WebSocket.OPEN) {
      return;
    }

    for (const symbol of symbolClients.keys()) {
      subscribeSymbol(symbol);
    }
  };

  const scheduleReconnect = () => {
    if (reconnectTimer) {
      return;
    }

    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connectFinnhub();
    }, reconnectDelayMs);

    reconnectDelayMs = Math.min(reconnectDelayMs * 2, 30000);
  };

  const connectFinnhub = () => {
    if (finnhubWs && (finnhubWs.readyState === WebSocket.OPEN || finnhubWs.readyState === WebSocket.CONNECTING)) {
      return;
    }

    finnhubWs = new WebSocket(`${FINNHUB_WS_URL}?token=${token}`);

    finnhubWs.on('open', () => {
      reconnectDelayMs = 1000;
      syncAllSymbols();
    });

    finnhubWs.on('message', (raw) => {
      try {
        const message = JSON.parse(raw.toString());
        if (message?.type !== 'trade' || !Array.isArray(message.data)) {
          return;
        }

        for (const trade of message.data) {
          const symbol = normalizeSymbol(trade.s);
          if (!symbol || !symbolClients.has(symbol)) {
            continue;
          }

          const payload = JSON.stringify({
            type: 'price',
            symbol,
            price: Number(trade.p),
            timestamp: Number(trade.t),
          });

          for (const client of symbolClients.get(symbol)) {
            if (client.readyState === WebSocket.OPEN) {
              client.send(payload);
            }
          }
        }
      } catch (error) {
        // ignore malformed payloads
      }
    });

    const onDisconnect = () => {
      scheduleReconnect();
    };

    finnhubWs.on('close', onDisconnect);
    finnhubWs.on('error', onDisconnect);
  };

  const removeClientFromSymbol = (client, symbol) => {
    const clients = symbolClients.get(symbol);
    if (!clients) {
      return;
    }

    clients.delete(client);

    if (clients.size === 0) {
      symbolClients.delete(symbol);
      unsubscribeSymbol(symbol);
    }
  };

  const cleanupClient = (client) => {
    const symbols = clientSymbols.get(client) || new Set();
    for (const symbol of symbols) {
      removeClientFromSymbol(client, symbol);
    }
    clientSymbols.delete(client);
  };

  wss.on('connection', (client) => {
    client.isAlive = true;
    clientSymbols.set(client, new Set());

    client.on('pong', () => {
      client.isAlive = true;
    });

    client.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        const type = msg?.type;
        const symbol = normalizeSymbol(msg?.symbol);

        if (!symbol || (type !== 'subscribe' && type !== 'unsubscribe')) {
          client.send(JSON.stringify({ type: 'error', message: 'Invalid WS payload' }));
          return;
        }

        const symbols = clientSymbols.get(client) || new Set();

        if (type === 'subscribe') {
          if (!symbols.has(symbol) && symbols.size >= MAX_SYMBOLS_PER_CLIENT) {
            client.send(JSON.stringify({ type: 'error', message: 'Max 20 symbols per client' }));
            return;
          }

          if (!symbols.has(symbol)) {
            symbols.add(symbol);
            clientSymbols.set(client, symbols);

            const existingClients = symbolClients.get(symbol) || new Set();
            const wasEmpty = existingClients.size === 0;
            existingClients.add(client);
            symbolClients.set(symbol, existingClients);

            if (wasEmpty) {
              subscribeSymbol(symbol);
            }
          }

          client.send(JSON.stringify({ type: 'subscribed', symbol }));
          return;
        }

        if (type === 'unsubscribe') {
          if (symbols.has(symbol)) {
            symbols.delete(symbol);
            clientSymbols.set(client, symbols);
            removeClientFromSymbol(client, symbol);
          }

          client.send(JSON.stringify({ type: 'unsubscribed', symbol }));
        }
      } catch (error) {
        client.send(JSON.stringify({ type: 'error', message: 'Invalid WS payload' }));
      }
    });

    client.on('close', () => {
      cleanupClient(client);
    });
  });

  const heartbeatTimer = setInterval(() => {
    for (const client of wss.clients) {
      if (client.isAlive === false) {
        client.terminate();
        continue;
      }

      client.isAlive = false;
      client.ping();
    }
  }, 30000);

  server.on('upgrade', (request, socket, head) => {
    if (request.url !== path) {
      return;
    }

    wss.handleUpgrade(request, socket, head, (wsClient) => {
      wss.emit('connection', wsClient, request);
    });
  });

  connectFinnhub();

  return {
    close: () => {
      clearInterval(heartbeatTimer);
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      if (finnhubWs) {
        finnhubWs.close();
      }
      wss.close();
    },
  };
};

module.exports = {
  createFinnhubWsRelay,
};
