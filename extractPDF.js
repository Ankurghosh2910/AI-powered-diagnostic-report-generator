// extractPDF.js
// Extracts text content from a PDF file using pdf-parse v1.
// This is far more token-efficient than sending raw PDF visually.
const fs       = require('fs');
const pdfParse = require('pdf-parse');

/**
 * Reads a PDF file and returns its extracted text content.
 * @param {string} filePath - Path to the PDF file
 * @returns {Promise<string>} Extracted text from the PDF
 */
async function extractPDFText(filePath) {
  const buffer = fs.readFileSync(filePath);
  const data   = await pdfParse(buffer);
  return data.text;
}

module.exports = { extractPDFText };
