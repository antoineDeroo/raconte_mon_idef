// Écrit sur la sortie standard un QR code PNG menant à APP_URL.
// Usage : node dist/scripts/generer-qrcode.js > qrcode.png
import QRCode from 'qrcode';
import { config } from '../config.js';

process.stdout.write(await QRCode.toBuffer(config.appUrl, { width: 1024, margin: 2 }));
