import { describe, expect, it } from 'vitest';
import { isKakaoPayAddress } from './supportLink';

describe('isKakaoPayAddress', () => {
  it.each([
    'https://link.kakaopay.com/__/example',
    'https://kakaopay.com/example',
    'https://qr.link.kakaopay.com/example?amount=1',
    'HTTPS://LINK.KAKAOPAY.COM/example',
  ])('is for %s', (address) => {
    expect(isKakaoPayAddress(address)).toBe(true);
  });

  it.each([
    'https://example.com/support',
    'https://evil-kakaopay.com/',
    'https://evilkakaopay.com/',
    'https://kakaopay.com.evil.com/',
    'https://kakaopay.com@evil.com/',
    'https://evil.com/kakaopay.com',
    'https://evil.com/?to=https://link.kakaopay.com/',
    'https://evil.com/#.kakaopay.com',
    'link.kakaopay.com/example',
    '',
  ])('is not for %s', (address) => {
    expect(isKakaoPayAddress(address)).toBe(false);
  });
});
