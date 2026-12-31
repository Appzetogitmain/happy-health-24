import type { OtpDeliveryAdapter, OtpDeliveryMessage } from './otp.js';

export type SmsIndiaConfig = {
  apiKey: string;
  senderId: string;
  baseUrl?: string;
  templateId?: string;
};

export function readSmsIndiaConfig(source: NodeJS.ProcessEnv = process.env): SmsIndiaConfig | null {
  const apiKey = source.SMSINDIA_API_KEY?.trim();
  const senderId = source.SMSINDIA_SENDER_ID?.trim();
  if (!apiKey || !senderId) return null;
  return {
    apiKey,
    senderId,
    baseUrl: (source.SMSINDIA_BASE_URL?.trim() || 'https://cloud.smsindiahub.in/api/mt/SendSMS').replace(/\/+$/, ''),
    templateId: source.SMSINDIA_TEMPLATE_ID?.trim() || undefined,
  };
}

export function createSmsIndiaAdapter(config: SmsIndiaConfig): OtpDeliveryAdapter {
  const baseUrl = config.baseUrl ?? 'https://cloud.smsindiahub.in/api/mt/SendSMS';
  return {
    async sendOtp(message: OtpDeliveryMessage): Promise<void> {
      const msisdn = message.destination.replace(/\D/g, '');
      const minutes = Math.max(1, Math.round(message.expiresInSeconds / 60));
      const text = `Your Happy Health 24 verification code is ${message.code}. It expires in ${minutes} minutes. Do not share it.`;
      const params = new URLSearchParams({
        APIKey: config.apiKey,
        senderid: config.senderId,
        channel: '2',
        DCS: '0',
        flashsms: '0',
        number: msisdn,
        text,
        route: '1',
      });
      if (config.templateId) params.set('dlttemplateid', config.templateId);

      const res = await fetch(`${baseUrl}?${params.toString()}`, { method: 'GET' });
      if (!res.ok) {
        throw new Error(`SMSIndia delivery failed with HTTP ${res.status}`);
      }
    },
  };
}
