const express = require('express');
const router = express.Router();
const { queryAll, queryGet, insertInto } = require('../db/init');

// GET /api/passes — List all passes
router.get('/', (req, res) => {
  const { date, sro } = req.query;
  const today = date || new Date().toISOString().split('T')[0];

  const passes = queryAll('passes', p => {
    if (p.scheduled_date !== today) return false;
    if (sro && p.sro_code !== sro) return false;
    return true;
  });

  res.json({ passes });
});

// GET /api/passes/:ref — Get a single pass
router.get('/:ref(*)', (req, res) => {
  const ref = req.params.ref;
  const pass = queryGet('passes', p => p.pde_ref === ref);
  if (!pass) {
    return res.status(404).json({ error: 'Pass not found' });
  }
  res.json(pass);
});

// POST /api/passes — Create a new pass
router.post('/', (req, res) => {
  const { pdeRef, bookingToken, applicantName, sroCode, sroName, scheduledDate, scheduledTime, slotNumber, slotCapacity, docType, articleType, visitors, checksum } = req.body;

  if (!pdeRef || !bookingToken || !applicantName || !sroCode || !scheduledDate || !scheduledTime || !visitors || !checksum) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Check duplicate
  const existing = queryGet('passes', p => p.pde_ref === pdeRef);
  if (existing) {
    return res.status(409).json({ error: 'Pass with this PDE reference already exists' });
  }

  const record = insertInto('passes', {
    pde_ref: pdeRef,
    booking_token: bookingToken,
    applicant_name: applicantName,
    sro_code: sroCode,
    sro_name: sroName || '',
    scheduled_date: scheduledDate,
    scheduled_time: scheduledTime,
    slot_number: slotNumber || 1,
    slot_capacity: slotCapacity || 25,
    doc_type: docType || '',
    article_type: articleType || '',
    visitors: visitors,
    checksum: checksum,
  });

  res.status(201).json({ id: record.id, pdeRef, message: 'Pass created successfully' });
});

module.exports = router;
