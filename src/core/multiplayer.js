/**
 * Serverless WebRTC P2P Multiplayer Controller powered by PeerJS.
 * Works across two different devices anywhere on GitHub Pages or localhost.
 */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'nitrox-racer-';

export function generateRoomCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export class MultiplayerClient {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.peer = null;
    this.conn = null;
    this.role = null; // 'host' | 'guest'
    this.roomCode = '';
    this.connected = false;
    this.lastSendTime = 0;
  }

  _getPeerConfig() {
    return {
      debug: 1,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
        ],
      },
    };
  }

  _wireConnection(conn, localInfo) {
    this.conn = conn;

    const handleOpen = () => {
      this.connected = true;
      this.send({ type: 'hello', ...localInfo });
      this.callbacks.onConnected?.(conn.peer);
    };

    if (conn.open) {
      handleOpen();
    } else {
      conn.on('open', handleOpen);
    }

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'hello') {
        this.callbacks.onRivalHello?.(msg);
      } else if (msg.type === 'start') {
        this.callbacks.onRaceStart?.(msg);
      } else if (msg.type === 'state') {
        this.callbacks.onRivalState?.(msg);
      } else if (msg.type === 'rematch') {
        this.callbacks.onRematch?.(msg);
      } else if (msg.type === 'carChange') {
        this.callbacks.onRivalCarChange?.(msg);
      }
    });

    conn.on('close', () => {
      this.connected = false;
      this.callbacks.onDisconnected?.('Friend disconnected from the race room.');
    });

    conn.on('error', (err) => {
      this.callbacks.onError?.(err?.message || 'Peer connection error');
    });
  }

  hostRoom(localInfo) {
    this.destroy();
    if (typeof window.Peer === 'undefined') {
      this.callbacks.onError?.('PeerJS library still loading or offline. Check internet connection.');
      return '';
    }

    this.role = 'host';
    this.roomCode = generateRoomCode();
    const peerId = `${PEER_PREFIX}${this.roomCode}`;

    this.peer = new window.Peer(peerId, this._getPeerConfig());

    this.peer.on('open', () => {
      this.callbacks.onRoomReady?.(this.roomCode);
    });

    this.peer.on('connection', (conn) => {
      if (this.conn && this.conn.open) {
        conn.close();
        return;
      }
      this._wireConnection(conn, localInfo);
    });

    this.peer.on('error', (err) => {
      this.callbacks.onError?.(err?.message || String(err?.type || 'Signaling error'));
    });

    return this.roomCode;
  }

  joinRoom(rawCode, localInfo) {
    this.destroy();
    if (typeof window.Peer === 'undefined') {
      this.callbacks.onError?.('PeerJS library still loading or offline. Check internet connection.');
      return;
    }

    const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) {
      this.callbacks.onError?.('Enter a valid 6-character room code.');
      return;
    }

    this.role = 'guest';
    this.roomCode = code;
    this.peer = new window.Peer(this._getPeerConfig());

    this.peer.on('open', () => {
      this.callbacks.onStatus?.(`Connecting to room ${code}...`);
      const conn = this.peer.connect(`${PEER_PREFIX}${code}`, { reliable: false });
      this._wireConnection(conn, localInfo);
    });

    this.peer.on('error', (err) => {
      const msg =
        err?.type === 'peer-unavailable'
          ? `Room "${code}" not found. Ask your friend to host first.`
          : err?.message || String(err?.type || 'Connection error');
      this.callbacks.onError?.(msg);
    });
  }

  send(payload) {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(payload);
      } catch {
        // Ignore transient WebRTC send queue hiccups
      }
    }
  }

  sendRaceState(nowMs, state) {
    if (!this.connected || nowMs - this.lastSendTime < 33) return;
    this.lastSendTime = nowMs;
    this.send({ type: 'state', ...state });
  }

  destroy() {
    this.connected = false;
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}
