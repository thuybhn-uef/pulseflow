import nodemailer from 'nodemailer';
import type { EmailDeliveryInfo, EmailMessage, EmailSendResult } from '../../domain/entities/auth.js';
import type { IEmailSender } from '../../domain/ports/auth.js';

export class EmailSender implements IEmailSender {
  private readonly info: EmailDeliveryInfo;
  constructor(private readonly env: NodeJS.ProcessEnv = process.env, private readonly http: typeof fetch = fetch) {
    this.info = env.RESEND_API_KEY?.trim() ? { configured: true, provider: 'resend' }
      : env.SMTP_HOST?.trim() && env.SMTP_USER?.trim() && env.SMTP_PASS?.trim()
        ? { configured: true, provider: 'smtp' } : { configured: false, provider: 'dev_preview' };
  }
  getDeliveryInfo(): EmailDeliveryInfo { return { ...this.info }; }
  async send(message: EmailMessage): Promise<EmailSendResult> {
    const from = this.env.MAIL_FROM?.trim() || this.env.SMTP_FROM?.trim() || 'PulseFlow + Otti <onboarding@resend.dev>';
    if (this.info.provider === 'resend') {
      const response = await this.http('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${this.env.RESEND_API_KEY!.trim()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [message.to], subject: message.subject, html: message.html, text: message.text }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error('Email delivery failed');
      return { delivery: 'sent', provider: 'resend' };
    }
    if (this.info.provider === 'smtp') {
      const port = Number(this.env.SMTP_PORT || 465);
      const transport = nodemailer.createTransport({ host: this.env.SMTP_HOST, port,
        secure: this.env.SMTP_SECURE === undefined ? port === 465 : this.env.SMTP_SECURE === 'true',
        auth: { user: this.env.SMTP_USER, pass: this.env.SMTP_PASS },
        connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 15_000 });
      try {
        await transport.sendMail({ from: this.env.MAIL_FROM?.trim() || this.env.SMTP_FROM?.trim() || `PulseFlow + Otti <${this.env.SMTP_USER}>`, ...message });
      } finally { transport.close(); }
      return { delivery: 'sent', provider: 'smtp' };
    }
    // Preview codes are deliberately confined to development logs.
    if (this.env.NODE_ENV !== 'production' && this.env.MAIL_DEV_PREVIEW !== 'false') console.info(`[PulseFlow email preview]\nTo: ${message.to}\n${message.text}`);
    return { delivery: 'dev_preview', provider: 'dev_preview' };
  }
}
