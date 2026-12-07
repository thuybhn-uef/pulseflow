import type { EmailMessage, EmailOtpPurpose } from '../entities/auth.js';

export function otpEmail(to: string, code: string, purpose: EmailOtpPurpose): EmailMessage {
  const reset = purpose === 'reset_password';
  const heading = reset ? 'Reset your password / Đặt lại mật khẩu' : 'Verify your email / Xác minh email';
  const text = `PulseFlow + Otti\n${heading}\n\n${code}\n\nYour code expires in 10 minutes. Mã có hiệu lực trong 10 phút.\nKeep this code private. If you did not request it, you can ignore this email.\nKhông chia sẻ mã này. Nếu bạn không yêu cầu, hãy bỏ qua email này.`;
  return { to, subject: `PulseFlow — ${reset ? 'Password reset' : 'Email verification'}`, text,
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#070b14;font-family:Arial,sans-serif;color:#eef6ff;padding:32px 16px">
      <div style="max-width:520px;margin:auto;background:#111c2d;border:1px solid #244057;border-radius:24px;padding:36px 28px">
        <div style="color:#67e8f9;font-size:24px;font-weight:bold">PulseFlow <span style="font-size:15px;color:#a7f3d0">+ Otti 🦦</span></div>
        <h1 style="font-size:23px;line-height:1.4;margin:28px 0 16px">${heading}</h1>
        <p style="color:#cbd5e1;line-height:1.7">Your next calm moment starts here. Use this code to continue.<br>Dùng mã bên dưới để tiếp tục cùng Otti.</p>
        <div style="background:#083344;border:1px solid #22d3ee;border-radius:16px;padding:24px 8px;text-align:center;font-size:38px;font-weight:bold;letter-spacing:8px;color:#a5f3fc">${code}</div>
        <p style="font-size:14px;color:#cbd5e1;line-height:1.7">Expires in <strong>10 minutes</strong> · Có hiệu lực trong <strong>10 phút</strong>.<br>Keep this code private. Không chia sẻ mã này.</p>
        <p style="font-size:12px;color:#94a3b8;line-height:1.7;border-top:1px solid #244057;padding-top:20px">If you did not request this code, ignore this email.<br>Nếu bạn không yêu cầu mã này, hãy bỏ qua email.</p>
      </div></body></html>` };
}
