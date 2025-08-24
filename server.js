// server.js
// Demo: WebSocket graceful close vs terminate vs half-open (blackhole),
// plus a control WebSocket that toggles iptables DROP and streams tcpdump.

import express from 'express';
import http from 'http';
import { WebSocketServer } from 'ws';
import { spawn } from 'child_process';

const PORT = Number(process.env.PORT || 8080);                 // main HTTP + WS (/ws)
const CONTROL_PORT = Number(process.env.CONTROL_PORT || 9090); // control WS (/control)

// ----------------------- HTTP + main WS (/ws) -----------------------
const app = express();
app.use(express.static('public'));

// tiny API for UI counters
const clients = new Set();
app.get('/api/clients', (_req, res) => res.json({ connected: clients.size }));

const httpServer = http.createServer(app);
httpServer.on('connection', (sock) => sock.setKeepAlive(true, 30_000));

const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

wss.on('connection', (ws, req) => {
  clients.add(ws);
  const ip = req.socket.remoteAddress;
  console.log('[main] client connected', ip);

  ws.on('message', (data) => {
    const s = data.toString();
    if (s === 'ping') ws.send('pong');
    if (s === 'kill') { console.log('[main] terminate()'); ws.terminate(); }
    if (s === 'close') { console.log('[main] graceful close'); ws.close(1000, 'bye'); }
  });

  ws.on('close', (code, reason) => {
    clients.delete(ws);
    console.log('[main] close', code, reason?.toString() || '');
  });

  ws.on('error', (e) => console.log('[main] error', e.code || e.message));
});

httpServer.listen(PORT, () => {
  console.log(`HTTP+WS (main)   : http://0.0.0.0:${PORT}   path=/ws`);
});

// ----------------------- Control WS (:9090 /control) -----------------------
const controlServer = http.createServer();
const wssCtl = new WebSocketServer({ server: controlServer, path: '/control' });

wssCtl.on('connection', (ws) => {
  console.log('[ctl] control client connected');
  let sniffProc = null;

  const send = (obj) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
  };

  // Spawn a child process and forward its stdout/stderr to the control WS
  const runCmd = (cmd, args = []) => {
    // IMPORTANT: force scripts to target the MAIN port via PORT env
    const env = { ...process.env, PORT: String(PORT) };
    const child = spawn(cmd, args, { env });
    child.stdout.on('data', (d) => send({ type: 'proc', cmd, stream: 'stdout', data: d.toString() }));
    child.stderr.on('data', (d) => send({ type: 'proc', cmd, stream: 'stderr', data: d.toString() }));
    child.on('close', (code, sig) => send({ type: 'proc', cmd, event: 'exit', code, sig }));
    return child;
  };

  ws.on('message', (buf) => {
    let msg;
    try { msg = JSON.parse(buf.toString()); } catch { return; }

    // Toggle blackhole (iptables DROP on the MAIN port)
    if (msg.op === 'blackhole') {
      const arg = msg.on ? 'on' : 'off';
      send({ type: 'blackhole', event: 'start', arg });
      runCmd('/usr/local/bin/blackhole', [arg]); // output streamed back as "proc"
      return;
    }

    // Print blackhole status
    if (msg.op === 'status') {
      runCmd('/usr/local/bin/blackhole', ['status']);
      return;
    }

    // Start tcpdump streaming
    if (msg.op === 'sniff' && !sniffProc) {
      const mode = msg.mode === 'flags' ? 'flags' : 'all';
      send({ type: 'sniff', event: 'starting', mode });
      sniffProc = runCmd('/usr/local/bin/sniff', [mode]);
      sniffProc.on('close', () => { sniffProc = null; send({ type: 'sniff', event: 'stopped' }); });
      return;
    }

    // Stop tcpdump streaming
    if (msg.op === 'sniffStop' && sniffProc) {
      send({ type: 'sniff', event: 'stopping' });
      try { sniffProc.kill('SIGINT'); } catch {}
      return;
    }
  });

  ws.on('close', () => {
    console.log('[ctl] control client disconnected');
    if (sniffProc) { try { sniffProc.kill('SIGINT'); } catch {} sniffProc = null; }
  });
});

controlServer.listen(CONTROL_PORT, () => {
  console.log(`WS control       : ws://0.0.0.0:${CONTROL_PORT}/control`);
  console.log('Open UI: http://localhost:8080');
});
