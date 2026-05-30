const path = require('path');
const fs = require('fs');

const DATA_FILE = path.resolve(__dirname, 'data.json');

// In-memory store
let store = {
  passes: [],
  queueEntries: [],
  auditLog: [],
  _nextPassId: 1,
  _nextQueueId: 1,
  _nextAuditId: 1,
};

function loadStore() {
  if (fs.existsSync(DATA_FILE)) {
    try {
      store = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    } catch (e) {
      console.warn('Could not load data file, starting fresh');
    }
  }
}

function saveStore() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

// ── Query Helpers ──

function queryAll(table, filterFn = () => true) {
  return (store[table] || []).filter(filterFn);
}

function queryGet(table, filterFn) {
  return (store[table] || []).find(filterFn) || null;
}

function insertInto(table, record) {
  if (table === 'passes') {
    record.id = store._nextPassId++;
  } else if (table === 'queueEntries') {
    record.id = store._nextQueueId++;
  } else if (table === 'auditLog') {
    record.id = store._nextAuditId++;
  }
  record.created_at = record.created_at || new Date().toISOString();
  store[table].push(record);
  saveStore();
  return record;
}

function updateWhere(table, filterFn, updateFn) {
  let count = 0;
  store[table].forEach((item) => {
    if (filterFn(item)) {
      updateFn(item);
      item.updated_at = new Date().toISOString();
      count++;
    }
  });
  if (count > 0) saveStore();
  return count;
}

// ── Init ──
function initDB() {
  loadStore();

  if (store.passes.length === 0) {
    seedDemoData();
  }

  console.log('Database initialized successfully (JSON file store)');
  return Promise.resolve();
}

function seedDemoData() {
  const today = new Date().toISOString().split('T')[0];
  const sroCode = 'MH-PUNE-03';
  const sroName = 'Sub-Registrar Office, Pune-3';

  const passes = [
    { ref: 'PDE/2025/MH/0047780', token: 'B-030', name: 'Anand Gokhale', time: '09:30 AM', slot: 1, article: 'Art. 25 – Sale', visitors: [{ name: 'Anand Gokhale', role: 'Buyer' }, { name: 'Meena Gokhale', role: 'Co-Buyer' }], chk: 'IGR2025X1A1A' },
    { ref: 'PDE/2025/MH/0047785', token: 'B-031', name: 'Meera Kulkarni', time: '09:30 AM', slot: 2, article: 'Art. 36 – Gift', visitors: [{ name: 'Meera Kulkarni', role: 'Donor' }], chk: 'IGR2025X2B2B' },
    { ref: 'PDE/2025/MH/0047790', token: 'B-032', name: 'Suresh Patil', time: '09:45 AM', slot: 3, article: 'Art. 25 – Sale', visitors: [{ name: 'Suresh Patil', role: 'Buyer' }, { name: 'Rekha Patil', role: 'Co-Buyer' }, { name: 'Adv. Shah', role: 'Advocate' }], chk: 'IGR2025X3C3C' },
    { ref: 'PDE/2025/MH/0047798', token: 'B-033', name: 'Priya Nair', time: '10:00 AM', slot: 4, article: 'Art. 25 – Sale', visitors: [{ name: 'Priya Nair', role: 'Buyer' }, { name: 'Vivek Nair', role: 'Co-Buyer' }], chk: 'IGR2025X4D4D' },
    { ref: 'PDE/2025/MH/0047803', token: 'B-034', name: 'Manoj Deshmukh', time: '10:15 AM', slot: 5, article: 'Art. 53 – PoA', visitors: [{ name: 'Manoj Deshmukh', role: 'Principal' }, { name: 'Adv. Joshi', role: 'Attorney' }], chk: 'IGR2025X5E5E' },
    { ref: 'PDE/2025/MH/0047808', token: 'B-035', name: 'Kavita Bhosale', time: '10:15 AM', slot: 6, article: 'Art. 25 – Sale', visitors: [{ name: 'Kavita Bhosale', role: 'Buyer' }, { name: 'Ramesh Bhosale', role: 'Co-Buyer' }, { name: 'Seller A', role: 'Seller' }, { name: 'Adv. Patil', role: 'Advocate' }], chk: 'IGR2025X6F6F' },
    { ref: 'PDE/2025/MH/0047811', token: 'B-036', name: 'Ravi Kulkarni', time: '10:30 AM', slot: 7, article: 'Art. 25 – Sale', visitors: [{ name: 'Ravi Kulkarni', role: 'Buyer' }], chk: 'IGR2025X7G7G' },
    { ref: 'PDE/2025/MH/0047815', token: 'B-037', name: 'Sunita More', time: '10:30 AM', slot: 8, article: 'Art. 57 – Lease', visitors: [{ name: 'Sunita More', role: 'Lessee' }, { name: 'Landlord Patil', role: 'Lessor' }], chk: 'IGR2025X8H8H' },
    { ref: 'PDE/2025/MH/0047821', token: 'B-042', name: 'Rajesh Kumar Sharma', time: '10:30 AM', slot: 3, article: 'Art. 25 – Sale', visitors: [{ name: 'Rajesh Kumar Sharma', role: 'Buyer' }, { name: 'Sunita Sharma', role: 'Co-Buyer' }, { name: 'Advocate P.B. Mehta', role: 'Authorized Rep.' }], chk: 'IGR2025A7F3B' },
    { ref: 'PDE/2025/MH/0047856', token: 'B-051', name: 'Anita Joshi', time: '11:00 AM', slot: 8, article: 'Art. 25 – Sale', visitors: [{ name: 'Anita Joshi', role: 'Buyer' }, { name: 'Ramesh Joshi', role: 'Co-Buyer' }], chk: 'IGR2025B8G4C' },
    { ref: 'PDE/2025/MH/0047890', token: 'B-067', name: 'Suresh Patil Jr', time: '11:30 AM', slot: 14, article: 'Art. 36 – Gift', visitors: [{ name: 'Suresh Patil Jr', role: 'Owner' }], chk: 'IGR2025C9H5D' },
  ];

  for (const p of passes) {
    insertInto('passes', {
      pde_ref: p.ref,
      booking_token: p.token,
      applicant_name: p.name,
      sro_code: sroCode,
      sro_name: sroName,
      scheduled_date: today,
      scheduled_time: p.time,
      slot_number: p.slot,
      slot_capacity: 25,
      doc_type: 'Sale Deed – Residential',
      article_type: p.article,
      visitors: p.visitors,
      checksum: p.chk,
    });
  }

  const queueSeeds = [
    { sroToken: 'SRO-025', ref: 'PDE/2025/MH/0047780', token: 'B-030', name: 'Anand Gokhale', visitors: 2, article: 'Art. 25 – Sale', time: '09:30 AM', checkIn: '09:45', status: 'done' },
    { sroToken: 'SRO-026', ref: 'PDE/2025/MH/0047785', token: 'B-031', name: 'Meera Kulkarni', visitors: 1, article: 'Art. 36 – Gift', time: '09:30 AM', checkIn: '09:52', status: 'done' },
    { sroToken: 'SRO-027', ref: 'PDE/2025/MH/0047790', token: 'B-032', name: 'Suresh Patil', visitors: 3, article: 'Art. 25 – Sale', time: '09:45 AM', checkIn: '09:58', status: 'done' },
    { sroToken: 'SRO-028', ref: 'PDE/2025/MH/0047798', token: 'B-033', name: 'Priya Nair', visitors: 2, article: 'Art. 25 – Sale', time: '10:00 AM', checkIn: '10:05', status: 'in-progress' },
    { sroToken: 'SRO-029', ref: 'PDE/2025/MH/0047803', token: 'B-034', name: 'Manoj Deshmukh', visitors: 2, article: 'Art. 53 – PoA', time: '10:15 AM', checkIn: '10:18', status: 'waiting' },
    { sroToken: 'SRO-030', ref: 'PDE/2025/MH/0047808', token: 'B-035', name: 'Kavita Bhosale', visitors: 4, article: 'Art. 25 – Sale', time: '10:15 AM', checkIn: '10:22', status: 'waiting' },
    { sroToken: 'SRO-031', ref: 'PDE/2025/MH/0047811', token: 'B-036', name: 'Ravi Kulkarni', visitors: 1, article: 'Art. 25 – Sale', time: '10:30 AM', checkIn: '10:25', status: 'waiting' },
    { sroToken: 'SRO-032', ref: 'PDE/2025/MH/0047815', token: 'B-037', name: 'Sunita More', visitors: 2, article: 'Art. 57 – Lease', time: '10:30 AM', checkIn: '10:29', status: 'waiting' },
  ];

  for (const q of queueSeeds) {
    insertInto('queueEntries', {
      sro_token: q.sroToken,
      pde_ref: q.ref,
      booking_token: q.token,
      applicant_name: q.name,
      visitor_count: q.visitors,
      visitors: [],
      article: q.article,
      sro_code: sroCode,
      scheduled_time: q.time,
      check_in_time: q.checkIn,
      status: q.status,
    });
  }

  console.log('Demo data seeded');
}

module.exports = { initDB, queryAll, queryGet, insertInto, updateWhere, store };
