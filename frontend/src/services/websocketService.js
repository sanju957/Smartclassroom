/**
 * WebSocket Connection Service for Teacher Real-Time Exam Monitoring
 * Connects to wss://<host>:8000/ws/monitoring/{exam_id}?token={jwt_token}
 * Features automatic keep-alive pings and connection state dispatch.
 */

const getWsBaseUrl = () => {
  const envWs = import.meta.env.VITE_WS_BASE_URL;
  if (envWs && envWs.trim() !== '') {
    return envWs.trim();
  }
  if (typeof window !== 'undefined' && window.location) {
    const host = window.location.hostname || 'localhost';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${host}:8000`;
  }
  return 'wss://localhost:8000';
};

const WS_BASE_URL = getWsBaseUrl();

export class ExamWebSocketClient {
  constructor(examId, token, { onMessage, onStatusChange, onError } = {}) {
    this.examId = examId;
    this.token = token;
    this.onMessage = onMessage || (() => {});
    this.onStatusChange = onStatusChange || (() => {});
    this.onError = onError || (() => {});
    this.socket = null;
    this.pingInterval = null;
    this.shouldReconnect = true;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
  }

  connect() {
    if (!this.examId || !this.token) {
      this.onStatusChange('disconnected');
      return;
    }

    this.onStatusChange('connecting');
    const wsUrl = `${WS_BASE_URL.replace(/\/$/, '')}/ws/monitoring/${this.examId}?token=${encodeURIComponent(this.token)}`;

    try {
      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        this.reconnectAttempts = 0;
        this.onStatusChange('connected');
        this.startHeartbeat();
      };

      this.socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          // Ignore pong frames from message consumer
          if (data?.event === 'pong') {
            return;
          }
          this.onMessage(data);
        } catch {
          this.onMessage({ event: 'raw', data: event.data });
        }
      };

      this.socket.onerror = (err) => {
        this.onError(err);
      };

      this.socket.onclose = (event) => {
        this.stopHeartbeat();
        this.onStatusChange('disconnected');

        // Only attempt reconnect if not closed due to policy violation (1008) and within attempt limit
        if (this.shouldReconnect && event.code !== 1008 && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts += 1;
          const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 10000);
          setTimeout(() => {
            if (this.shouldReconnect) {
              this.connect();
            }
          }, delay);
        }
      };
    } catch (err) {
      this.onStatusChange('disconnected');
      this.onError(err);
    }
  }

  startHeartbeat() {
    this.stopHeartbeat();
    this.pingInterval = setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.socket.send(JSON.stringify({ type: 'ping' }));
      }
    }, 25000);
  }

  stopHeartbeat() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  send(data) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      try {
        const payload = typeof data === 'string' ? data : JSON.stringify(data);
        this.socket.send(payload);
        return true;
      } catch (err) {
        console.warn('Failed to send WebSocket message:', err);
      }
    }
    return false;
  }

  disconnect() {
    this.shouldReconnect = false;
    this.stopHeartbeat();
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.onStatusChange('disconnected');
  }
}

export default ExamWebSocketClient;

