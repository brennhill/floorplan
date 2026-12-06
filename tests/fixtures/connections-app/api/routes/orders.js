import express from 'express';
import { charge } from '../payments.js';

const router = express.Router();
router.get('/orders', (req, res) => res.json([]));
router.post('/orders', async (req, res) => res.json(await charge(req.body)));
export default router;
