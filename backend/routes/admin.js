const express = require('express');
const Perfume = require('../models/Perfume');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Всички admin маршрути искат админ
router.use(requireAdmin);

// Създаване
router.post('/perfumes', async (req, res) => {
  try {
    const p = await Perfume.create(req.body);
    res.status(201).json(p);
  } catch (e) {
    res.status(400).json({ error: e.message || 'Create failed' });
  }
});

// Редакция
router.put('/perfumes/:id', async (req, res) => {
  try {
    const p = await Perfume.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!p) return res.status(404).json({ error: 'Not found' });
    res.json(p);
  } catch (e) {
    res.status(400).json({ error: e.message || 'Update failed' });
  }
});

// Изтриване
router.delete('/perfumes/:id', async (req, res) => {
  try {
    const p = await Perfume.findByIdAndDelete(req.params.id);
    if (!p) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Delete failed' });
  }
});

module.exports = router;
