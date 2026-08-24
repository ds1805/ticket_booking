const nodemailer = require('nodemailer');

let transporter = null;

async function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587');
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
  } else {
    try {
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      console.log('📬 Configured Ethereal Test Email Account:', testAccount.user);
    } catch (err) {
      console.warn('⚠️ Could not create Ethereal account, fallback to JSON log transport:', err.message);
      transporter = nodemailer.createTransport({
        jsonTransport: true
      });
    }
  }

  return transporter;
}

/**
 * Send Booking Confirmation Email with QR Code
 */
async function sendBookingConfirmationEmail({ userEmail, userName, bookingRef, eventTitle, eventDate, venueName, seatCodes, totalAmount, qrCodeData }) {
  try {
    const activeTransporter = await getTransporter();
    const fromAddress = process.env.SMTP_FROM || 'EventHub Tickets <tickets@eventhub.com>';

    const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 16px; overflow: hidden; border: 1px solid #334155;">
        <div style="background: linear-gradient(135deg, #6366f1 0%, #a855f7 100%); padding: 32px 24px; text-align: center;">
          <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 800; tracking: -0.5px;">🎟️ Booking Confirmed!</h1>
          <p style="margin: 8px 0 0 0; color: #e0e7ff; font-size: 14px;">Your tickets for <strong>${eventTitle}</strong> are ready.</p>
        </div>

        <div style="padding: 24px;">
          <div style="background: #1e293b; padding: 20px; border-radius: 12px; margin-bottom: 24px; border: 1px solid #334155;">
            <p style="margin: 0 0 8px 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">Booking Reference</p>
            <p style="margin: 0; font-size: 24px; font-weight: 800; color: #38bdf8; letter-spacing: 2px;">${bookingRef}</p>
          </div>

          <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
            <tr>
              <td style="padding: 8px 0; color: #94a3b8; font-size: 14px;">Customer Name:</td>
              <td style="padding: 8px 0; color: #ffffff; font-size: 14px; font-weight: 600; text-align: right;">${userName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #94a3b8; font-size: 14px;">Event:</td>
              <td style="padding: 8px 0; color: #ffffff; font-size: 14px; font-weight: 600; text-align: right;">${eventTitle}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #94a3b8; font-size: 14px;">Venue:</td>
              <td style="padding: 8px 0; color: #ffffff; font-size: 14px; font-weight: 600; text-align: right;">${venueName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #94a3b8; font-size: 14px;">Show Date & Time:</td>
              <td style="padding: 8px 0; color: #ffffff; font-size: 14px; font-weight: 600; text-align: right;">${new Date(eventDate).toLocaleString()}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #94a3b8; font-size: 14px;">Seats:</td>
              <td style="padding: 8px 0; color: #a855f7; font-size: 16px; font-weight: 800; text-align: right;">${seatCodes.join(', ')}</td>
            </tr>
            <tr>
              <td style="padding: 12px 0 0 0; color: #94a3b8; font-size: 14px; border-top: 1px dashed #334155;">Total Paid:</td>
              <td style="padding: 12px 0 0 0; color: #4ade80; font-size: 18px; font-weight: 800; text-align: right; border-top: 1px dashed #334155;">₹${totalAmount.toFixed(2)}</td>
            </tr>
          </table>

          <div style="text-align: center; background: #1e293b; padding: 24px; border-radius: 12px; border: 1px solid #334155;">
            <p style="margin: 0 0 16px 0; font-size: 14px; color: #cbd5e1; font-weight: 600;">Scan at Entrance</p>
            <img src="${qrCodeData}" alt="QR Ticket Code" style="width: 180px; height: 180px; border-radius: 8px; background: white; padding: 10px;" />
            <p style="margin: 12px 0 0 0; font-size: 11px; color: #64748b;">Present this QR code on your mobile device at venue admission.</p>
          </div>
        </div>

        <div style="background: #020617; padding: 16px; text-align: center; font-size: 12px; color: #64748b;">
          Thank you for choosing EventHub Booking Engine!
        </div>
      </div>
    `;

    const info = await activeTransporter.sendMail({
      from: fromAddress,
      to: userEmail,
      subject: `🎟️ Ticket Confirmed: ${eventTitle} (${bookingRef})`,
      html: htmlContent
    });

    if (nodemailer.getTestMessageUrl(info)) {
      console.log(`✉️ Email Preview URL for ${userEmail}: ${nodemailer.getTestMessageUrl(info)}`);
    }

    return info;
  } catch (error) {
    console.error('Error sending confirmation email:', error);
  }
}

/**
 * Send Waitlist Seat Offer Email
 */
async function sendWaitlistOfferEmail({ userEmail, userName, eventTitle, categoryName, seatCode, offerExpiresAt, claimUrl }) {
  try {
    const activeTransporter = await getTransporter();
    const fromAddress = process.env.SMTP_FROM || 'EventHub Tickets <tickets@eventhub.com>';

    const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 16px; overflow: hidden; border: 1px solid #f59e0b;">
        <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 32px 24px; text-align: center;">
          <h1 style="margin: 0; color: #ffffff; font-size: 26px; font-weight: 800;">⚡ Seat Available from Waitlist!</h1>
          <p style="margin: 8px 0 0 0; color: #fef3c7; font-size: 14px;">A seat in <strong>${categoryName}</strong> has just opened up for you.</p>
        </div>

        <div style="padding: 24px;">
          <p style="font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            Hi <strong>${userName}</strong>,<br/>
            Good news! A ticket for <strong>${eventTitle}</strong> (Seat: <strong style="color: #f59e0b;">${seatCode}</strong>) is now available.
          </p>

          <div style="background: #1e293b; padding: 16px; border-radius: 12px; margin: 20px 0; border: 1px solid #334155; text-align: center;">
            <p style="margin: 0 0 6px 0; font-size: 12px; color: #ef4444; text-transform: uppercase; font-weight: 800;">⏰ Offer Expires At</p>
            <p style="margin: 0; font-size: 20px; font-weight: 800; color: #ffffff;">${new Date(offerExpiresAt).toLocaleTimeString()}</p>
            <p style="margin: 6px 0 0 0; font-size: 12px; color: #94a3b8;">You have limited time to complete your booking before it passes to the next person in line.</p>
          </div>

          <div style="text-align: center; margin-top: 28px;">
            <a href="${claimUrl}" style="background: linear-gradient(135deg, #6366f1 0%, #a855f7 100%); color: #ffffff; padding: 14px 32px; border-radius: 12px; font-weight: 800; text-decoration: none; display: inline-block; font-size: 16px; box-shadow: 0 4px 14px rgba(99, 102, 241, 0.4);">
              Claim & Book Seat Now →
            </a>
          </div>
        </div>
      </div>
    `;

    const info = await activeTransporter.sendMail({
      from: fromAddress,
      to: userEmail,
      subject: `⚡ Waitlist Offer: Seat ${seatCode} for ${eventTitle}`,
      html: htmlContent
    });

    if (nodemailer.getTestMessageUrl(info)) {
      console.log(`✉️ Waitlist Email Preview URL for ${userEmail}: ${nodemailer.getTestMessageUrl(info)}`);
    }

    return info;
  } catch (error) {
    console.error('Error sending waitlist offer email:', error);
  }
}

module.exports = {
  sendBookingConfirmationEmail,
  sendWaitlistOfferEmail
};
