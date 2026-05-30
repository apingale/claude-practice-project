const express = require('express');
const router = express.Router();
const { queryAll, queryGet, insertInto, updateWhere } = require('../db/init');
const { getOccupancy, SLOT_CAPACITY, SRO_CODE } = require('../services/slotManager');

// GET /api/queue — Get current queue state
router.get('/', (req, res) => {
  const sro = req.query.sro || SRO_CODE;
  const today = new Date().toISOString().split('T')[0];

  const entries = queryAll('queueEntries', e =>
    e.sro_code === sro && e.created_at.startsWith(today)
  );

  const stats = {
    checkedIn: entries.filter(e => e.status !== 'done').length,
    waiting: entries.filter(e => e.status === 'waiting').length,
    inProgress: entries.filter(e => e.status === 'in-progress').length,
    done: entries.filter(e => e.status === 'done').length,
    skipped: entries.filter(e => e.status === 'skipped').length,
    total: entries.length,
    capacity: SLOT_CAPACITY,
    slotsLeft: Math.max(0, SLOT_CAPACITY - entries.filter(e => e.status !== 'done').length),
  };

  const nowServing = entries.find(e => e.status === 'in-progress');

  res.json({ entries, stats, nowServing: nowServing || null });
});

// PATCH /api/queue/:token/status — Update queue entry status
router.patch('/:token/status', (req, res) => {
  const io = req.app.get('io');
  const { token } = req.params;
  const { status, counterNumber } = req.body;

  const validStatuses = ['waiting', 'in-progress', 'done', 'skipped'];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
  }

  const entry = queryGet('queueEntries', e => e.sro_token === token);
  if (!entry) {
    return res.status(404).json({ error: 'Queue entry not found' });
  }

  // If calling (in-progress), reset any other in-progress to waiting
  if (status === 'in-progress') {
    updateWhere('queueEntries',
      e => e.sro_code === entry.sro_code && e.status === 'in-progress',
      e => { e.status = 'waiting'; }
    );
  }

  // Update the entry
  updateWhere('queueEntries',
    e => e.sro_token === token,
    e => {
      e.status = status;
      if (counterNumber) e.counter_number = counterNumber;
    }
  );

  // Audit log
  insertInto('auditLog', {
    action: `STATUS_${status.toUpperCase()}`,
    pde_ref: entry.pde_ref,
    sro_token: token,
    details: JSON.stringify({ counterNumber }),
    result: 'OK'
  });

  // Emit events
  io.to(entry.sro_code).emit('status-change', {
    sroToken: token,
    applicantName: entry.applicant_name,
    status,
    counterNumber: counterNumber || entry.counter_number,
  });

  if (status === 'in-progress') {
    io.to(entry.sro_code).emit('now-serving', {
      sroToken: token,
      applicantName: entry.applicant_name,
      counterNumber: counterNumber || Math.ceil(Math.random() * 4),
    });
  }

  res.json({ success: true, token, status, message: `Token ${token} marked as ${status}` });
});

// GET /api/queue/stats — Summary stats only
router.get('/stats', (req, res) => {
  const sro = req.query.sro || SRO_CODE;
  const today = new Date().toISOString().split('T')[0];

  const entries = queryAll('queueEntries', e =>
    e.sro_code === sro && e.created_at.startsWith(today)
  );

  const stats = { waiting: 0, 'in-progress': 0, done: 0, skipped: 0 };
  entries.forEach(e => { stats[e.status] = (stats[e.status] || 0) + 1; });

  const active = stats.waiting + stats['in-progress'];

  res.json({
    ...stats,
    totalActive: active,
    capacity: SLOT_CAPACITY,
    slotsLeft: Math.max(0, SLOT_CAPACITY - active),
    occupancyPercent: Math.round((active / SLOT_CAPACITY) * 100),
  });
});

module.exports = router;
