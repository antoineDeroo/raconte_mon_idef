// QR code menant à l'application (APP_URL). Public : il sert à être imprimé et affiché.
import { Router } from 'express';
import QRCode from 'qrcode';
import { config } from '../config.js';

const router = Router();

router.get('/qrcode.png', async (req, res) => {
  res.type('png');
  res.send(await QRCode.toBuffer(config.appUrl, { width: 1024, margin: 2 }));
});

router.get('/qrcode.svg', async (req, res) => {
  res.type('svg');
  res.send(await QRCode.toString(config.appUrl, { type: 'svg', margin: 2 }));
});

export default router;
