/**
 * Helper utilities for formatting and generating WhatsApp and Telegram contact links
 */

export function cleanWhatsAppNumber(phone: string | null | undefined): string {
  if (!phone) return '';
  // Remove spaces, dashes, parentheses, plus signs
  let cleaned = phone.replace(/[^0-9]/g, '');

  // Handle common Saudi local format: 05XXXXXXXX -> 9665XXXXXXXX
  if (cleaned.startsWith('05') && cleaned.length === 10) {
    cleaned = '966' + cleaned.substring(1);
  } else if (cleaned.startsWith('00966')) {
    cleaned = cleaned.substring(2);
  }

  return cleaned;
}

export function getWhatsAppUrl(phone: string | null | undefined, message: string | null | undefined): string | null {
  const cleanNumber = cleanWhatsAppNumber(phone);
  if (!cleanNumber || cleanNumber.length < 8) return null;
  const encodedText = message ? encodeURIComponent(message.trim()) : '';
  return `https://wa.me/${cleanNumber}${encodedText ? `?text=${encodedText}` : ''}`;
}

export function cleanTelegramUsername(handle: string | null | undefined): string {
  if (!handle) return '';
  let cleaned = handle.trim();
  // Remove https://t.me/ or t.me/
  cleaned = cleaned.replace(/^https?:\/\/t\.me\//i, '').replace(/^t\.me\//i, '');
  // Remove leading @
  cleaned = cleaned.replace(/^@+/, '');
  // Remove trailing slashes or spaces
  cleaned = cleaned.replace(/\/+$/, '').trim();
  return cleaned;
}

export function getTelegramUrl(handle: string | null | undefined): string | null {
  const cleanUser = cleanTelegramUsername(handle);
  if (!cleanUser) return null;
  return `https://t.me/${cleanUser}`;
}
