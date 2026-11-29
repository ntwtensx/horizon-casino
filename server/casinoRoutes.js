// server/casinoRoutes.js
// 🧩 ตัวรวม Express Router ทั้งหมดของ Horizon Casino (แยกโดเมนไว้ใน server/routes/)

const express = require('express');
const slotAndStreamRoutes = require('./routes/slotAndStreamRoutes');
const accountBankRoutes = require('./routes/accountBankRoutes');
const courtRoutes = require('./routes/courtRoutes');
const rpsRoutes = require('./routes/rpsRoutes');
const safeRoutes = require('./routes/safeRoutes');
const microRoutes = require('./routes/microRoutes');

const router = express.Router();

router.use(slotAndStreamRoutes);
router.use(accountBankRoutes);
router.use(courtRoutes);
router.use(rpsRoutes);
router.use(safeRoutes);
router.use(microRoutes);

module.exports = router;