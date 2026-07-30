"use client";

type FeedRealtimeHandler = (event: MessageEvent<string>) => void;
type ConnectionHandler = (state: "connecting" | "live" | "offline") => void;

let socket: WebSocket | null = null;
let reconnectTimer: number | undefined;
let closeTimer: number | undefined;
let stopped = false;
let reconnectAttempt = 0;
let currentConnectionState: "connecting" | "live" | "offline" = "offline";

const messageHandlers = new Set<FeedRealtimeHandler>();
const connectionHandlers = new Set<ConnectionHandler>();

function emitConnection(state: "connecting" | "live" | "offline") {
  currentConnectionState = state;
  connectionHandlers.forEach((handler) => handler(state));
}

function getSocketUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_WS_URL?.trim();
  if (configuredUrl) {
    const url = new URL(configuredUrl);
    url.searchParams.set("channel", "feed");
    return url.toString();
  }
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  return `${protocol}://${window.location.host}/ws?channel=feed`;
}

function clearReconnectTimer() {
  if (reconnectTimer) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
  }
}

function scheduleReconnect() {
  clearReconnectTimer();
  if (stopped || messageHandlers.size === 0) return;
  const delay = Math.min(20_000, 1_000 * 2 ** reconnectAttempt);
  reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
  reconnectTimer = window.setTimeout(connectFeedSocket, delay);
}

function connectFeedSocket() {
  stopped = false;
  if (
    socket &&
    (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
  ) {
    emitConnection(socket.readyState === WebSocket.OPEN ? "live" : "connecting");
    return;
  }

  emitConnection("connecting");
  socket = new WebSocket(getSocketUrl());
  socket.addEventListener("open", () => {
    reconnectAttempt = 0;
    emitConnection("live");
  });
  socket.addEventListener("message", (event) => {
    messageHandlers.forEach((handler) => handler(event));
  });
  socket.addEventListener("error", () => emitConnection("offline"));
  socket.addEventListener("close", () => {
    socket = null;
    emitConnection("offline");
    scheduleReconnect();
  });
}

export function subscribeFeedRealtime(
  onMessage: FeedRealtimeHandler,
  onConnection?: ConnectionHandler,
) {
  messageHandlers.add(onMessage);
  if (onConnection) {
    connectionHandlers.add(onConnection);
    onConnection(currentConnectionState);
  }
  stopped = false;
  if (closeTimer) {
    window.clearTimeout(closeTimer);
    closeTimer = undefined;
  }
  clearReconnectTimer();
  connectFeedSocket();

  return () => {
    messageHandlers.delete(onMessage);
    if (onConnection) connectionHandlers.delete(onConnection);
    if (messageHandlers.size > 0) return;

    stopped = true;
    clearReconnectTimer();
    closeTimer = window.setTimeout(() => {
      socket?.close();
      socket = null;
    }, 90_000);
  };
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    if (
      messageHandlers.size > 0 &&
      (!socket || socket.readyState === WebSocket.CLOSED)
    ) {
      stopped = false;
      reconnectAttempt = 0;
      connectFeedSocket();
    }
  });
}
