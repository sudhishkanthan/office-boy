export const emailService = {
  /**
   * Retrieves all simulated sent emails from localStorage
   */
  getSentEmails(): Array<any> {
    try {
      const saved = localStorage.getItem('obss-sent-emails');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  },

  /**
   * Clear the simulated email log
   */
  clearEmails(): void {
    localStorage.removeItem('obss-sent-emails');
  },

  /**
   * Save a simulated email to the local store and logs it
   */
  async saveAndLogEmail(to: string, subject: string, bodyHtml: string) {
    const newEmail = {
      id: `mail-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      to,
      subject,
      bodyHtml,
      sentAt: new Date().toISOString()
    };

    try {
      const current = this.getSentEmails();
      localStorage.setItem('obss-sent-emails', JSON.stringify([newEmail, ...current]));
    } catch (e) {
      console.error("Failed to save simulated email:", e);
    }

    // Output formatted email mock to the console
    console.log(
      `%c[EMAIL SERVICE] Sending Email To: ${to}\nSubject: ${subject}\n\n%c${bodyHtml.replace(/<[^>]*>/g, '')}`,
      'color: #215893; font-weight: bold; font-size: 13px;',
      'color: #333333; font-size: 11px;'
    );
  },

  /**
   * Sends the Awaiting Approval confirmation email
   */
  async sendPaymentReceivedEmail(
    userName: string,
    email: string,
    planName: string,
    amount: number,
    time: string
  ): Promise<void> {
    const subject = `[Office Boy] Payment Received - Awaiting Approval`;
    const bodyHtml = `
      <div style="font-family: sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #215893;">Hello ${userName},</h2>
        <p>We have received your payment request for the <strong>${planName}</strong>.</p>
        <p>Our team is currently verifying the transaction. Below are your request details:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">User Name:</td>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">${userName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">Email:</td>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">${email}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">Selected Plan:</td>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">${planName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">Amount:</td>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">₹${amount}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold;">Submitted Time:</td>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9;">${new Date(time).toLocaleString()}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-weight: bold; color: #d97706;">Status:</td>
            <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; color: #d97706; font-weight: bold;">Awaiting Approval</td>
          </tr>
        </table>
        <p style="color: #64748b; font-size: 12px; font-style: italic;">
          *Please note: This is not your license key email. Your premium features will unlock automatically once your payment is reviewed and approved by the administrator.
        </p>
        <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 20px 0;" />
        <p style="color: #94a3b8; font-size: 11px;">Office Boy Co. - Dynamic Workplace Licensing & ERP</p>
      </div>
    `;

    await this.saveAndLogEmail(email, subject, bodyHtml);
  },

  /**
   * Sends the License Key & Activation Instructions email upon approval
   */
  async sendLicenseApprovedEmail(
    userName: string,
    email: string,
    planName: string,
    licenseKey: string,
    purchaseDate: string,
    expiryDate?: string
  ): Promise<void> {
    const subject = `🎉 Congratulations! Your Office Boy License is Active`;
    const expiryInfo = expiryDate 
      ? `<p><strong>License Expiry Date:</strong> ${new Date(expiryDate).toLocaleDateString('en-GB')}</p>` 
      : `<p><strong>License Expiry Date:</strong> Lifetime Validity</p>`;

    const bodyHtml = `
      <div style="font-family: sans-serif; max-width: 600px; padding: 25px; border: 2px solid #ffd133; border-radius: 16px; background-color: #fafbfc;">
        <h2 style="color: #215893; margin-top: 0;">🎉 Congratulations, ${userName}!</h2>
        <p>Your payment has been successfully verified, and your premium workspace features are now ready for activation.</p>
        
        <div style="background-color: #215893; color: white; padding: 15px; border-radius: 10px; text-align: center; margin: 20px 0; border: 1px solid #1a4675;">
          <p style="margin: 0; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #ffd133; font-weight: bold;">Your License Key</p>
          <h3 style="margin: 8px 0 0 0; font-family: monospace; font-size: 20px; letter-spacing: 2px;">${licenseKey}</h3>
        </div>

        <h4 style="color: #0f172a; margin-bottom: 8px;">License Details:</h4>
        <ul style="padding-left: 20px; margin-top: 0; line-height: 1.6;">
          <li><strong>Plan Name:</strong> ${planName}</li>
          <li><strong>Purchase Date:</strong> ${new Date(purchaseDate).toLocaleDateString('en-GB')}</li>
          ${expiryDate ? `<li><strong>Expiry Date:</strong> ${new Date(expiryDate).toLocaleDateString('en-GB')}</li>` : `<li><strong>Expiry Date:</strong> Lifetime (No Expiration)</li>`}
        </ul>

        <h4 style="color: #0f172a; margin-bottom: 8px;">Activation Instructions:</h4>
        <ol style="padding-left: 20px; margin-top: 0; line-height: 1.6; color: #334155;">
          <li>Launch the **Office Boy** application.</li>
          <li>Log in using your Google account: <strong>${email}</strong>.</li>
          <li>On the licensing/activation page, copy and paste the license key shown above.</li>
          <li>Click <strong>Activate License</strong> to immediately unlock all enterprise modules.</li>
        </ol>

        <p style="color: #475569; font-size: 13px; line-height: 1.5; margin-top: 20px;">
          Thank you for choosing Office Boy as your operations center. If you have any technical issues, feel free to reply directly to this mail.
        </p>

        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="color: #94a3b8; font-size: 11px; text-align: center;">Office Boy Co. - Built for CPA & Audit Management</p>
      </div>
    `;

    await this.saveAndLogEmail(email, subject, bodyHtml);
  },

  /**
   * Sends the Payment Rejection email with reason
   */
  async sendPaymentRejectedEmail(
    userName: string,
    email: string,
    planName: string,
    reason: string
  ): Promise<void> {
    const subject = `[Office Boy] Action Required: Payment Request Declined`;
    const bodyHtml = `
      <div style="font-family: sans-serif; max-width: 600px; padding: 20px; border: 1px solid #f87171; border-radius: 12px; background-color: #fffafb;">
        <h2 style="color: #dc2626; margin-top: 0;">Hello ${userName},</h2>
        <p>Your payment verification request for the <strong>${planName}</strong> has been declined.</p>
        
        <div style="border-left: 4px solid #dc2626; background-color: #fef2f2; padding: 15px; border-radius: 0 10px 10px 0; margin: 20px 0;">
          <p style="margin: 0; font-weight: bold; color: #991b1b; font-size: 13px;">Reason for Rejection:</p>
          <p style="margin: 5px 0 0 0; color: #b91c1c; font-size: 13px; font-style: italic;">"${reason}"</p>
        </div>

        <p style="color: #475569; font-size: 13px; line-height: 1.5;">
          Please review the reason above. Your account currently remains unlicensed. If this was a mistake, or if you wish to try again:
        </p>
        <ul style="color: #475569; font-size: 13px; line-height: 1.6;">
          <li>Log back in and submit a new payment verification.</li>
          <li>Ensure the UTR / Transaction ID precisely matches your bank statement receipt.</li>
          <li>Ensure the uploaded screenshot shows a successful transfer confirmation.</li>
        </ul>

        <hr style="border: 0; border-top: 1px solid #f3f4f6; margin: 20px 0;" />
        <p style="color: #94a3b8; font-size: 11px;">Office Boy Co. - Support Team</p>
      </div>
    `;

    await this.saveAndLogEmail(email, subject, bodyHtml);
  }
};
