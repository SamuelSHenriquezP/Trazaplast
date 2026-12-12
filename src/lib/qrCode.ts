import QRCode from 'qrcode';

export function buildPublicPassportUrl(publicToken: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/pasaporte/${encodeURIComponent(publicToken)}`;
  }
  return `https://trazaplast.web.app/pasaporte/${encodeURIComponent(publicToken)}`;
}

export async function generateQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 240,
    margin: 1,
    color: {
      dark: '#102F2E',
      light: '#FFFFFF',
    },
  });
}
