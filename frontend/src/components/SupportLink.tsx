import { isKakaoPayAddress } from '../lib/supportLink';

/**
 * 후원하기, at the end of the credit strip's line: out of the site, in a new tab. A KakaoPay
 * address gets KakaoPay's own button, which its terms ask for as it is - the file untouched,
 * at its own 140×32, with none of our press or hover. Any other address gets a quiet text link.
 *
 * The file is in public/ rather than imported: Vite would write one this small into the
 * script, for every visitor of every server.
 */
export function SupportLink({ address }: { address: string }) {
  // The tabIndex is for Safari, whose Tab passes links over without one.
  const leaving = { href: address, target: '_blank', rel: 'noopener noreferrer', tabIndex: 0 };

  if (!isKakaoPayAddress(address)) {
    return (
      <a className="credit__support" {...leaving}>
        후원하기
      </a>
    );
  }

  return (
    <div className="credit__kakaopay">
      <span className="credit__kakaopay-label">서버비 후원</span>
      <a className="credit__kakaopay-button" {...leaving}>
        <img
          src={`${import.meta.env.BASE_URL}kakaopay/btn_send_tiny.png`}
          width={140}
          height={32}
          alt="카카오페이 송금으로 후원하기"
        />
      </a>
    </div>
  );
}
