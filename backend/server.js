require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const QRCode = require('qrcode');
const { initDB, queryGet } = require('./db/init');
const passesRouter = require('./routes/passes');
const checkinRouter = require('./routes/checkin');
const queueRouter = require('./routes/queue');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PATCH'] }
});

// Middleware
app.use(cors());
app.use(express.json());

// Serve UI files
app.use('/ui', express.static(path.join(__dirname, '..', 'UI')));

// Make io accessible to routes
app.set('io', io);

// Routes
app.use('/api/passes', passesRouter);
app.use('/api/checkin', checkinRouter);
app.use('/api/queue', queueRouter);

// QR Code generation endpoint
app.get('/api/qr/:ref(*)', async (req, res) => {
  const ref = req.params.ref;
  const pass = queryGet('passes', p => p.pde_ref === ref);
  if (!pass) {
    return res.status(404).json({ error: 'Pass not found' });
  }

  const qrPayload = JSON.stringify({
    ref: pass.pde_ref,
    token: pass.booking_token,
    sro: pass.sro_code,
    date: pass.scheduled_date,
    time: pass.scheduled_time,
    visitors: pass.visitors.length,
    names: pass.visitors.map(v => v.name).join('|'),
    roles: pass.visitors.map(v => v.role).join('|'),
    slot: pass.slot_number,
    cap: pass.slot_capacity,
    article: pass.article_type,
    chk: pass.checksum
  });

  try {
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 300,
      margin: 1,
      color: { dark: '#0F2649', light: '#FFFFFF' },
      errorCorrectionLevel: 'H'
    });

    // Convert data URL to buffer and send as PNG
    const base64 = qrDataUrl.replace(/^data:image\/png;base64,/, '');
    const buffer = Buffer.from(base64, 'base64');
    res.set('Content-Type', 'image/png');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate QR code' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Socket.IO connection
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  socket.on('join-sro', (sroCode) => {
    socket.join(sroCode);
    console.log(`${socket.id} joined room: ${sroCode}`);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

// Initialize DB and start server
const PORT = process.env.PORT || 3000;

initDB().then(() => {
  server.listen(PORT, () => {
    console.log(`IGR Queue Backend running on http://localhost:${PORT}`);
    console.log(`UI available at http://localhost:${PORT}/ui/`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});
