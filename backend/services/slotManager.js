const { queryAll, queryGet, insertInto, updateWhere } = require('../db/init');

const SLOT_CAPACITY = 25;
const SRO_CODE = 'MH-PUNE-03';

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function getOccupancy(sroCode = SRO_CODE) {
  const today = todayISO();
  const entries = queryAll('queueEntries', e =>
    e.sro_code === sroCode &&
    e.created_at.startsWith(today) &&
    (e.status === 'waiting' || e.status === 'in-progress')
  );
  return entries.length;
}

function getTotalCheckedIn(sroCode = SRO_CODE) {
  const today = todayISO();
  return queryAll('queueEntries', e =>
    e.sro_code === sroCode && e.created_at.startsWith(today)
  ).length;
}

function generateSROToken(sroCode = SRO_CODE) {
  const today = todayISO();
  const entries = queryAll('queueEntries', e =>
    e.sro_code === sroCode && e.created_at.startsWith(today)
  );

  let nextNum = 25;
  if (entries.length > 0) {
    const last = entries[entries.length - 1];
    const match = last.sro_token.match(/SRO-0*(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }

  return `SRO-${String(nextNum).padStart(3, '0')}`;
}

function isDuplicate(pdeRef, sroCode = SRO_CODE) {
  const today = todayISO();
  const existing = queryGet('queueEntries', e =>
    e.pde_ref === pdeRef && e.sro_code === sroCode && e.created_at.startsWith(today)
  );
  return !!existing;
}

function validatePass(passData, scannerSRO = SRO_CODE) {
  const today = todayISO();

  if (passData.scheduled_date !== today) {
    return { valid: false, status: 'WRONG_DATE', message: 'This pass is not valid for today' };
  }

  if (passData.sro_code !== scannerSRO) {
    return { valid: false, status: 'WRONG_SRO', message: 'This pass is for a different SRO office' };
  }

  if (isDuplicate(passData.pde_ref, scannerSRO)) {
    return { valid: false, status: 'DUPLICATE', message: 'This pass has already been scanned today' };
  }

  const occupancy = getOccupancy(scannerSRO);
  if (occupancy >= SLOT_CAPACITY) {
    return { valid: false, status: 'SLOT_FULL', message: 'Slot capacity reached — redirect to next slot' };
  }

  return { valid: true, status: 'APPROVED', message: 'Pass verified — proceed to registration' };
}

module.exports = {
  SLOT_CAPACITY,
  SRO_CODE,
  getOccupancy,
  getTotalCheckedIn,
  generateSROToken,
  isDuplicate,
  validatePass
};
