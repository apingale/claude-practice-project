const express = require('express');
const router = express.Router();
const { queryGet, insertInto } = require('../db/init');
const { validatePass, generateSROToken, getOccupancy, SLOT_CAPACITY, SRO_CODE } = require('../services/slotManager');

// POST /api/checkin — Scanner submits a check-in
router.post('/', (req, res) => {
  const io = req.app.get('io');
  const { pdeRef, bookingToken, visitors, article, scheduledTime, sroCode } = req.body;

  if (!pdeRef) {
    return res.status(400).json({ error: 'Missing pdeRef' });
  }

  const scannerSRO = sroCode || SRO_CODE;

  // Look up the pass
  const pass = queryGet('passes', p => p.pde_ref === pdeRef);

  // Build validation data
  const validationData = pass ? {
    pde_ref: pass.pde_ref,
    sro_code: pass.sro_code,
    scheduled_date: pass.scheduled_date,
  } : {
    pde_ref: pdeRef,
    sro_code: scannerSRO,
    scheduled_date: new Date().toISOString().split('T')[0],
  };

  // Validate
  const validation = validatePass(validationData, scannerSRO);

  // Log the attempt
  insertInto('auditLog', {
    action: 'CHECKIN_ATTEMPT',
    pde_ref: pdeRef,
    details: JSON.stringify(req.body),
    result: validation.status
  });

  if (!validation.valid) {
    return res.status(validation.status === 'DUPLICATE' ? 409 : 422).json({
      success: false,
      status: validation.status,
      message: validation.message,
    });
  }

  // Generate token and create queue entry
  const sroToken = generateSROToken(scannerSRO);
  const checkInTime = new Date().toTimeString().slice(0, 5);
  const visitorData = visitors || (pass ? pass.visitors : []);
  const visitorCount = Array.isArray(visitorData) ? visitorData.length : parseInt(visitorData) || 1;
  const applicantName = (Array.isArray(visitorData) && visitorData[0]?.name)
    ? visitorData[0].name
    : (pass ? pass.applicant_name : 'Unknown');

  insertInto('queueEntries', {
    sro_token: sroToken,
    pde_ref: pdeRef,
    booking_token: bookingToken || (pass ? pass.booking_token : ''),
    applicant_name: applicantName,
    visitor_count: visitorCount,
    visitors: visitorData,
    article: article || (pass ? pass.article_type : ''),
    sro_code: scannerSRO,
    scheduled_time: scheduledTime || (pass ? pass.scheduled_time : ''),
    check_in_time: checkInTime,
    status: 'waiting',
  });

  // Build response
  const occupancy = getOccupancy(scannerSRO);
  const counterNumber = Math.ceil(Math.random() * 4);

  const responsePayload = {
    success: true,
    status: 'APPROVED',
    message: validation.message,
    sroToken,
    applicantName,
    pdeRef,
    bookingToken: bookingToken || (pass ? pass.booking_token : ''),
    visitorCount,
    visitors: visitorData,
    article: article || (pass ? pass.article_type : ''),
    scheduledTime: scheduledTime || (pass ? pass.scheduled_time : ''),
    checkInTime,
    sroCode: scannerSRO,
    counterNumber,
    occupancy,
    capacity: SLOT_CAPACITY,
    estimatedWait: `${5 + (occupancy * 3)} min`,
  };

  // Emit real-time event to dashboard
  io.to(scannerSRO).emit('new-checkin', {
    sroToken,
    applicantName,
    pdeRef,
    bookingToken: responsePayload.bookingToken,
    visitorCount,
    visitors: visitorData,
    article: responsePayload.article,
    checkInTime,
    status: 'waiting',
    isNew: true,
  });

  // Audit success
  insertInto('auditLog', {
    action: 'CHECKIN_SUCCESS',
    pde_ref: pdeRef,
    sro_token: sroToken,
    details: JSON.stringify({ counterNumber, occupancy }),
    result: 'APPROVED'
  });

  res.status(201).json(responsePayload);
});

module.exports = router;
