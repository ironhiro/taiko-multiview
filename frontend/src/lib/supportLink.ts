/**
 * Whether the 후원 address is KakaoPay's. Its official button may stand for KakaoPay alone, so
 * an address anywhere else gets the plain link. Judged by the parsed host, never by the text:
 * "evil-kakaopay.com" and "kakaopay.com.evil.com" both contain the name.
 */
export function isKakaoPayAddress(address: string): boolean {
  let host: string;
  try {
    host = new URL(address).hostname;
  } catch {
    return false;
  }
  return host === 'kakaopay.com' || host.endsWith('.kakaopay.com');
}
