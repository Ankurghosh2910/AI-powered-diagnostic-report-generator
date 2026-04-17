// index.js
// Express server — receives extracted text from frontend and orchestrates DDR generation.
require('dotenv').config();
const express  = require('express');
const path     = require('path');
const fs       = require('fs');
const os       = require('os');
const { generateDDR } = require('./generateDDR');

const outputsDir = path.join(os.tmpdir(), 'outputs');
if (!fs.existsSync(outputsDir)) fs.mkdirSync(outputsDir, { recursive: true });

const app = express();

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json({ limit: '20mb' })); // Allow large text payloads

// ── POST /generate ────────────────────────────────────────────────────────────
app.post('/generate', async (req, res) => {
  const { inspectionText, thermalText } = req.body;

  if (!inspectionText || !thermalText) {
    return res.status(400).json({
      success: false,
      error: 'Both inspectionText and thermalText are required.'
    });
  }

  try {
    console.log(`\n[${new Date().toISOString()}] Generating DDR...`);
    console.log(`  Inspection text length: ${inspectionText.length}`);
    console.log(`  Thermal text length:    ${thermalText.length}`);

    const ddrData = await generateDDR(inspectionText, thermalText);

    // Save an audit copy to outputs/
    const timestamp = Date.now();
    const outFile   = path.join(outputsDir, `${timestamp}_ddr.json`);
    fs.writeFileSync(outFile, JSON.stringify(ddrData, null, 2));
    console.log(`[✓] DDR saved → ${outFile}`);

    res.json({ success: true, ddr: ddrData });

  } catch (err) {
    console.error('[✗] Error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Global error handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[!] Middleware error:', err.message);
  res.status(400).json({ success: false, error: err.message });
});

// ── Start server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🏠  DDR Generator (Client-Side Extract) running → http://localhost:${PORT}\n`);
});
