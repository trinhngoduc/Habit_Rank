import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

function loadAppletFirebaseConfig() {
  try {
    const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (parsed && typeof parsed === 'object' && parsed.apiKey) {
        return parsed;
      }
    }
  } catch {
    // Ignore invalid optional applet config file
  }
  return null;
}

app.get(['/focus', '/focus/', '/focus/focus.html'], (req, res) => {
  const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(302, '/' + q);
});

app.use(express.static(__dirname, {
  extensions: ['html']
}));

app.get('/api/firebase-config', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fileCfg = loadAppletFirebaseConfig();
  const apiKey = process.env.FIREBASE_API_KEY || fileCfg?.apiKey || '';
  if (!apiKey) {
    return res.json({ configured: false });
  }
  res.json({
    configured: true,
    config: {
      apiKey,
      authDomain: process.env.FIREBASE_AUTH_DOMAIN || fileCfg?.authDomain || '',
      projectId: process.env.FIREBASE_PROJECT_ID || fileCfg?.projectId || '',
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || fileCfg?.storageBucket || '',
      messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || fileCfg?.messagingSenderId || '',
      appId: process.env.FIREBASE_APP_ID || fileCfg?.appId || '',
      firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || fileCfg?.firestoreDatabaseId || ''
    }
  });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
