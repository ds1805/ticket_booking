const QRCode = require('qrcode');

/**
 * Generate a Base64 Data URL for a given booking reference payload
 * @param {Object} payload 
 * @returns {Promise<string>} Base64 Data URL
 */
async function generateQRCode(payload) {
  try {
    const dataString = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const qrDataUrl = await QRCode.toDataURL(dataString, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      quality: 0.92,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    });
    return qrDataUrl;
  } catch (error) {
    console.error('Error generating QR code:', error);
    throw error;
  }
}

module.exports = { generateQRCode };
