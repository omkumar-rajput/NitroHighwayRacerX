/**
 * Serverless Multi-Friend WebRTC P2P Star-Topology Hub powered by PeerJS.
 * Supports unlimited friends in one room, synced lobby roster, live race settings,
 * and 30Hz multi-car position/finish broadcasting across any devices.
 */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'nitrox-racer-';

/**
 * Shared race-start synchronisation.
 *
 * When the host starts a race it stamps the `start` broadcast with
 * `startAt`: a wall-clock timestamp (Date.now() epoch milliseconds)
 * START_SYNC_LEAD_MS in the future. Every client — the host included —
 * begins its countdown when its own wall clock reaches `startAt`, so
 * all countdowns (and GO moments) line up regardless of one-way
 * message latency.
 *
 * Backwards compatibility: guests connected to an older host build
 * receive no `startAt` and fall back to starting on receipt (the
 * pre-sync behaviour); computeStartDelayMs returns null in that case.
 */
export const START_SYNC_LEAD_MS = 2000;
export const MAX_START_DELAY_MS = 10000;

export function computeStartDelayMs(startAt, nowMs = Date.now()) {
  if (typeof startAt !== 'number' || !Number.isFinite(startAt)) return null;
  return Math.max(0, Math.min(MAX_START_DELAY_MS, startAt - nowMs));
}

function sanitizePlayerName(raw, fallback = 'Friend') {
  const cleaned = String(raw ?? '')
    .replace(/[<>"'&\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 14);
  return cleaned || fallback;
}

export function generateRoomCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

/**
 * Optional TURN relay servers.
 *
 * By default the game connects peers with STUN alone (see
 * _getPeerConfig below). STUN cannot traverse every NAT/firewall
 * combination, so some players on restrictive networks can never
 * connect to a room. If you run (or rent) a TURN server, list it here
 * and it will be appended to the ICE server list for every peer:
 *
 *   export const TURN_SERVERS = [
 *     { urls: 'turn:turn.example.com:3478', username: 'racer', credential: 'secret' },
 *   ];
 *
 * Leave the array empty to keep the exact STUN-only behaviour.
 * TURN relays the full game traffic through the server, so expect
 * bandwidth costs on whoever operates it.
 */
export const TURN_SERVERS = [];

export class MultiplayerClient {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.peer = null;
    this.hostConn = null; // Guest -> Host DataConnection
    this.guestConns = new Map(); // Host -> Map<peerId, DataConnection>
    this.roster = new Map(); // playerId -> { id, name, carId, gender, isHost }
    this.remoteStates = new Map(); // playerId -> latest telemetry
    this.role = null; // 'host' | 'guest'
    this.localId = 'local';
    this.roomCode = '';
    this.connected = false;
    this.lastSendTime = 0;
    this.lastWorldBroadcast = 0;
    this.rttMs = 0;
    this._pingTimer = null;
    this.hostSettings = {
      trackId: 'endless',
      sprintKm: 10,
      respawnMode: 'blink', // 'blink' | 'elim'
      trafficMode: 'none', // 'none' | 'light' | 'dense'
      combatMode: 'on', // 'on' | 'clean'
      nitroMode: 'standard', // 'standard' | 'unlimited' | 'off'
      skyMode: 'free', // 'free' | '0'..'5'
    };
  }

  _getPeerConfig() {
    const iceServers = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ];
    // Optional TURN relays (see TURN_SERVERS above). When the list is
    // empty — the default — the config is identical to STUN-only.
    for (const turn of TURN_SERVERS) {
      if (turn && turn.urls) iceServers.push(turn);
    }
    return {
      debug: 1,
      config: {
        iceServers,
      },
    };
  }

  _emitRoster() {
    this.callbacks.onRosterUpdate?.(Array.from(this.roster.values()), this.hostSettings);
  }

  _broadcastToGuests(payload) {
    for (const conn of this.guestConns.values()) {
      if (conn.open) {
        try {
          conn.send(payload);
        } catch {
          // ignore transient send hiccups
        }
      }
    }
  }

  _wireHostConnection(conn) {
    const pid = conn.peer;
    this.guestConns.set(pid, conn);

    conn.on('open', () => {
      this.connected = true;
      conn.send({
        type: 'roster',
        players: Array.from(this.roster.values()),
        settings: this.hostSettings,
      });
    });

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'hello' || msg.type === 'profileUpdate') {
        this.roster.set(pid, {
          id: pid,
          name: sanitizePlayerName(msg.name, 'Friend'),
          carId: msg.carId || 'nitro-xgt',
          gender: msg.gender === 'female' ? 'female' : 'male',
          isHost: false,
        });
        const rosterPayload = {
          type: 'roster',
          players: Array.from(this.roster.values()),
          settings: this.hostSettings,
        };
        this._broadcastToGuests(rosterPayload);
        this._emitRoster();
        this.callbacks.onConnected?.(this.roster.size);
      } else if (msg.type === 'state') {
        this.remoteStates.set(pid, { ...msg, _rxTime: performance.now() });
        if (msg.fin) this.callbacks.onRemoteFinish?.(pid, msg);
        if (msg.dnf) this.callbacks.onRemoteDNF?.(pid, msg);
      } else if (msg.type === 'ping') {
        if (conn.open) conn.send({ type: 'pong', t: msg.t });
      } else if (msg.type === 'pong') {
        this.rttMs = Math.max(1, Math.round(performance.now() - (msg.t || performance.now())));
        this.callbacks.onPing?.(this.rttMs);
      } else if (msg.type === 'combatHit') {
        if (msg.targetId === this.localId) {
          this.callbacks.onCombatHit?.(msg);
        } else {
          const targetConn = this.guestConns.get(msg.targetId);
          if (targetConn && targetConn.open) targetConn.send(msg);
        }
      } else if (msg.type === 'stopRace') {
        this._broadcastToGuests(msg);
        this.callbacks.onRaceStopped?.(msg);
      } else if (msg.type === 'rematch') {
        this.callbacks.onRematch?.(pid);
      } else if (msg.type === 'reaction') {
        this._broadcastToGuests(msg);
        this.callbacks.onReaction?.(msg);
      }
    });

    const removeGuest = () => {
      this.guestConns.delete(pid);
      this.roster.delete(pid);
      this.remoteStates.delete(pid);
      this.connected = this.guestConns.size > 0;
      const rosterPayload = {
        type: 'roster',
        players: Array.from(this.roster.values()),
        settings: this.hostSettings,
      };
      this._broadcastToGuests(rosterPayload);
      this._emitRoster();
      this.callbacks.onPlayerLeft?.(pid);
    };

    conn.on('close', removeGuest);
    conn.on('error', removeGuest);
  }

  hostRoom(localInfo, initialSettings) {
    this.destroy();
    if (typeof window.Peer === 'undefined') {
      this.callbacks.onError?.('PeerJS library still loading or offline. Check internet connection.');
      return '';
    }

    this.role = 'host';
    this.localId = 'host';
    this.roomCode = generateRoomCode();
    if (initialSettings) this.hostSettings = { ...initialSettings };

    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    this.peer = new window.Peer(peerId, this._getPeerConfig());

    this.peer.on('open', (id) => {
      this.localId = id;
      this.roster.set(this.localId, {
        id: this.localId,
        name: sanitizePlayerName(localInfo.name, 'Host'),
        carId: localInfo.carId || 'nitro-xgt',
        gender: localInfo.gender === 'female' ? 'female' : 'male',
        isHost: true,
      });
      this._emitRoster();
      this.callbacks.onRoomReady?.(this.roomCode);
    });

    this.peer.on('connection', (conn) => {
      this._wireHostConnection(conn);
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

    this.peer.on('open', (id) => {
      this.localId = id;
      this.callbacks.onStatus?.(`Connecting to room ${code}...`);
      const conn = this.peer.connect(`${PEER_PREFIX}${code}`, { reliable: false });
      this.hostConn = conn;

      const sendHello = () => {
        this.connected = true;
        conn.send({ type: 'hello', ...localInfo });
        this.callbacks.onConnected?.(1);
        clearInterval(this._pingTimer);
        this._pingTimer = setInterval(() => {
          if (conn.open) {
            try { conn.send({ type: 'ping', t: performance.now() }); } catch {}
          }
        }, 2000);
      };

      if (conn.open) sendHello();
      else conn.on('open', sendHello);

      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'roster') {
          this.roster.clear();
          for (const p of msg.players || []) {
            this.roster.set(p.id, {
              ...p,
              name: sanitizePlayerName(p?.name, 'Friend'),
            });
          }
          if (msg.settings) this.hostSettings = msg.settings;
          this._emitRoster();
          this.callbacks.onSettingsSync?.(this.hostSettings);
        } else if (msg.type === 'start') {
          this.callbacks.onRaceStart?.(msg);
        } else if (msg.type === 'worldState') {
          const playersObj = msg.players || {};
          const rxNow = performance.now();
          for (const [pid, st] of Object.entries(playersObj)) {
            if (pid === this.localId) continue;
            this.remoteStates.set(pid, { ...st, _rxTime: rxNow });
            if (st.fin) this.callbacks.onRemoteFinish?.(pid, st);
            if (st.dnf) this.callbacks.onRemoteDNF?.(pid, st);
          }
        } else if (msg.type === 'ping') {
          if (conn.open) conn.send({ type: 'pong', t: msg.t });
        } else if (msg.type === 'pong') {
          this.rttMs = Math.max(1, Math.round(performance.now() - (msg.t || performance.now())));
          this.callbacks.onPing?.(this.rttMs);
        } else if (msg.type === 'combatHit') {
          if (msg.targetId === this.localId) {
            this.callbacks.onCombatHit?.(msg);
          }
        } else if (msg.type === 'stopRace') {
          this.callbacks.onRaceStopped?.(msg);
        } else if (msg.type === 'reaction') {
          this.callbacks.onReaction?.(msg);
        }
      });

      conn.on('close', () => {
        this.connected = false;
        this.callbacks.onDisconnected?.('Host closed the race room.');
      });

      conn.on('error', (err) => {
        this.callbacks.onError?.(err?.message || 'Peer connection error');
      });
    });

    this.peer.on('error', (err) => {
      const msg =
        err?.type === 'peer-unavailable'
          ? `Room "${code}" not found. Ask your friend to host first.`
          : err?.message || String(err?.type || 'Connection error');
      this.callbacks.onError?.(msg);
    });
  }

  updateLocalProfile(localInfo) {
    if (this.role === 'host') {
      if (this.roster.has(this.localId)) {
        this.roster.set(this.localId, {
          id: this.localId,
          ...localInfo,
          name: sanitizePlayerName(localInfo?.name, 'Host'),
          gender: localInfo?.gender === 'female' ? 'female' : 'male',
          isHost: true,
        });
        this._broadcastToGuests({
          type: 'roster',
          players: Array.from(this.roster.values()),
          settings: this.hostSettings,
        });
        this._emitRoster();
      }
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({
        type: 'profileUpdate',
        ...localInfo,
        name: sanitizePlayerName(localInfo?.name, 'Friend'),
        gender: localInfo?.gender === 'female' ? 'female' : 'male',
      });
    }
  }

  updateHostSettings(settings) {
    if (this.role !== 'host') return;
    this.hostSettings = { ...this.hostSettings, ...settings };
    this._broadcastToGuests({
      type: 'roster',
      players: Array.from(this.roster.values()),
      settings: this.hostSettings,
    });
    this._emitRoster();
  }

  broadcastStart(payload) {
    if (this.role !== 'host') return null;
    // Stamp the broadcast with the shared countdown start moment and
    // return it so the host can schedule its own countdown against
    // the exact same timestamp it sent to the guests.
    const startAt = Date.now() + START_SYNC_LEAD_MS;
    this._broadcastToGuests({ type: 'start', ...payload, startAt });
    return startAt;
  }

  sendCombatHit(payload) {
    if (this.role === 'host') {
      const targetConn = this.guestConns.get(payload.targetId);
      if (targetConn && targetConn.open) {
        try {
          targetConn.send({ type: 'combatHit', ...payload });
        } catch {
          // ignore
        }
      }
    } else if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send({ type: 'combatHit', ...payload });
      } catch {
        // ignore
      }
    }
  }

  stopRaceMatch(byName) {
    const payload = { type: 'stopRace', by: byName || 'Player' };
    if (this.role === 'host') {
      this._broadcastToGuests(payload);
    } else if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send(payload);
      } catch {
        // ignore
      }
    }
  }

  sendRaceState(nowMs, state, immediate = false) {
    if (this.role === 'host') {
      this.remoteStates.set(this.localId, state);
      if (immediate || nowMs - this.lastWorldBroadcast >= 33) {
        this.lastWorldBroadcast = nowMs;
        const players = {};
        for (const [pid, st] of this.remoteStates.entries()) {
          players[pid] = st;
        }
        this._broadcastToGuests({ type: 'worldState', players });
      }
      return;
    }

    if (!this.hostConn || !this.hostConn.open) return;
    if (!immediate && nowMs - this.lastSendTime < 33) return;
    this.lastSendTime = nowMs;
    try {
      this.hostConn.send({ type: 'state', ...state });
    } catch {
      // ignore transient congestion
    }
  }

  requestRematch() {
    if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({ type: 'rematch' });
    }
  }

  sendReaction(emoji, text, fromName) {
    const payload = { type: 'reaction', emoji, text, from: fromName || 'Racer' };
    if (this.role === 'host') {
      this._broadcastToGuests(payload);
    } else if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send(payload);
      } catch {
        // ignore
      }
    }
  }

  destroy() {
    clearInterval(this._pingTimer);
    this._pingTimer = null;
    this.rttMs = 0;
    this.connected = false;
    this.roster.clear();
    this.remoteStates.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    for (const c of this.guestConns.values()) {
      try {
        c.close();
      } catch {
        // ignore
      }
    }
    this.guestConns.clear();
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
