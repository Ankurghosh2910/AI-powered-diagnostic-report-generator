// index.js
// Express server — handles PDF uploads and orchestrates DDR generation.
require('dotenv').config();
const express  = require('express');
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const os       = require('os');
const { generateDDR } = require('./generateDDR');

const uploadDir = path.join(os.tmpdir(), 'uploads');
const outputsDir = path.join(os.tmpdir(), 'outputs');

// ── Auto-create required directories ──────────────────────────────────────────
[uploadDir, outputsDir].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const app = express();

// ── Multer config: disk storage, PDF-only, 50MB limit ────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename:    (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },   // 50 MB max per file
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Only PDF files are allowed. Please upload .pdf files.'));
    }
    cb(null, true);
  }
});

// ── Static frontend ───────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ── POST /generate ────────────────────────────────────────────────────────────
app.post(
  '/generate',
  upload.fields([
    { name: 'inspection_report', maxCount: 1 },
    { name: 'thermal_report',    maxCount: 1 }
  ]),
  async (req, res) => {
    // Validate both files are present
    if (!req.files?.['inspection_report'] || !req.files?.['thermal_report']) {
      return res.status(400).json({
        success: false,
        error: 'Both files are required: inspection_report and thermal_report.'
      });
    }

    const inspectionPath = req.files['inspection_report'][0].path;
    const thermalPath    = req.files['thermal_report'][0].path;

    try {
      console.log(`\n[${new Date().toISOString()}] Generating DDR...`);
      console.log('  Inspection:', req.files['inspection_report'][0].originalname);
      console.log('  Thermal:   ', req.files['thermal_report'][0].originalname);

      const ddrData = await generateDDR(inspectionPath, thermalPath);

      // Save an audit copy to outputs/
      const timestamp = Date.now();
      const outFile   = path.join(outputsDir, `${timestamp}_ddr.json`);
      fs.writeFileSync(outFile, JSON.stringify(ddrData, null, 2));
      console.log(`[✓] DDR saved → ${outFile}`);

      res.json({ success: true, ddr: ddrData });

    } catch (err) {
      console.error('[✗] Error:', err.message);
      res.status(500).json({ success: false, error: err.message });

    } finally {
      // Always clean up temp uploaded files
      [inspectionPath, thermalPath].forEach(filePath => {
        try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch (_) {}
      });
    }
  }
);

// ── Global error handler (catches multer errors etc.) ────────────────────────
app.use((err, req, res, next) => {
  console.error('[!] Middleware error:', err.message);
  res.status(400).json({ success: false, error: err.message });
});

// ── Start server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🏠  DDR Generator (OpenAI GPT-4o) running → http://localhost:${PORT}\n`);
});
