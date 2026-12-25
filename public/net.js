const RETRY_MS = 1000;

/** WebSocket that reconnects by itself. `handlers` is keyed by message type. */
export function connect(handlers) {
  let socket;
  const open = () => {
    socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      handlers[message.t]?.(message);
    };
    socket.onclose = () => {
      handlers.lost();
      setTimeout(open, RETRY_MS);
    };
  };
  open();
  return (message) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
}
