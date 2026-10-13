/**
 * Wrapper Resend. Se RESEND_API_KEY nao estiver configurada (dev), apenas
 * imprime no console (modo "dry-run"), o que permite testar localmente sem
 * mandar email de verdade.
 */
import { Resend } from 'resend';

let _resend = null;

function getResend() {
    if (_resend) return _resend;
    const key = process.env.RESEND_API_KEY;
    if (!key) return null;
    _resend = new Resend(key);
    return _resend;
}

export async function sendEmail({ to, subject, html, text }) {
    const from = process.env.RESEND_FROM || 'FinManager <onboarding@resend.dev>';
    const r = getResend();
    if (!r) {
        console.log('\n[EMAIL DRY-RUN] RESEND_API_KEY nao configurada.');
        console.log('  to:', to);
        console.log('  subject:', subject);
        console.log('  text:', (text || '').slice(0, 500));
        console.log('  --- (configure RESEND_API_KEY para enviar de verdade)\n');
        return { ok: true, dryRun: true };
    }
    const out = await r.emails.send({ from, to, subject, html, text });
    if (out.error) throw new Error('email_falhou: ' + (out.error.message || JSON.stringify(out.error)));
    return { ok: true, id: out.data && out.data.id };
}

const APP_URL = () => (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export function magicLinkEmail(email, token) {
    const url = `${APP_URL()}/auth/magic/${token}`;
    return {
        to: email,
        subject: 'Seu link de acesso ao FinManager',
        html: emailLayout({
            title: 'Entrar no FinManager',
            preheader: 'Clique no botao abaixo para entrar.',
            body: `
                <p>Ola!</p>
                <p>Clique no botao abaixo para entrar no FinManager. O link expira em 15 minutos.</p>
                <p style="text-align:center;margin:32px 0">
                    <a href="${url}" style="display:inline-block;background:#1FAB68;color:#04261a;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:999px">Entrar no FinManager</a>
                </p>
                <p style="color:#777;font-size:12px">Se nao foi voce que pediu, ignore este email.</p>
                <p style="color:#777;font-size:12px;word-break:break-all">Link: ${url}</p>
            `
        }),
        text: `Para entrar no FinManager, abra:\n${url}\n\nO link expira em 15 minutos.`
    };
}

export function inviteEmail({ email, familyName, inviterName, token }) {
    const url = `${APP_URL()}/invite/${token}`;
    return {
        to: email,
        subject: `Voce foi convidado para a familia "${familyName}" no FinManager`,
        html: emailLayout({
            title: 'Convite para o FinManager',
            preheader: `${inviterName || 'Alguem'} convidou voce para a familia "${familyName}".`,
            body: `
                <p>Ola!</p>
                <p><strong>${escapeHtml(inviterName || 'Alguem')}</strong> convidou voce para participar da familia <strong>${escapeHtml(familyName)}</strong> no FinManager.</p>
                <p>Clique no botao abaixo para aceitar. Voce vai criar uma conta (se ainda nao tiver) e ja vai entrar na familia automaticamente.</p>
                <p style="text-align:center;margin:32px 0">
                    <a href="${url}" style="display:inline-block;background:#1FAB68;color:#04261a;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:999px">Aceitar convite</a>
                </p>
                <p style="color:#777;font-size:12px">O convite expira em 7 dias.</p>
                <p style="color:#777;font-size:12px;word-break:break-all">Link: ${url}</p>
            `
        }),
        text: `Voce foi convidado para a familia "${familyName}" no FinManager. Aceite em:\n${url}\n\nO convite expira em 7 dias.`
    };
}

function emailLayout({ title, preheader, body }) {
    return `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:#f4f6f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
  <span style="display:none;max-height:0;overflow:hidden">${escapeHtml(preheader || '')}</span>
  <div style="max-width:520px;margin:0 auto;padding:24px">
    <div style="background:#0f1f1a;color:#e6f0eb;border-radius:14px;padding:22px 18px">
      <div style="font-weight:700;font-size:18px">FinManager</div>
      <div style="opacity:.7;font-size:12px">Gestao financeira familiar</div>
    </div>
    <div style="background:#fff;color:#1d2520;border-radius:14px;padding:24px;margin-top:12px;line-height:1.5">
      ${body}
    </div>
    <div style="text-align:center;color:#999;font-size:11px;margin-top:14px">
      FinManager - este email foi enviado automaticamente
    </div>
  </div>
</body></html>`;
}

function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, m => ({
        '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    })[m]);
}
