import { QRCodeDecoderErrorCorrectionLevel, QRCodeEncoder } from '@zxing/library';

export function formatRs(paise: number): string {
  const neg = paise < 0;
  const abs = Math.abs(paise) / 100;
  const str = abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${neg ? '-' : ''}₹${str}`;
}

function numberToIndianWords(num: number): string {
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const twoDigits = (n: number) =>
    n < 20 ? ones[n]! : `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`;
  const threeDigits = (n: number) => {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return `${h ? ones[h] + ' Hundred' + (r ? ' ' : '') : ''}${r ? twoDigits(r) : ''}`;
  };
  if (num === 0) return 'Zero';
  let n = Math.floor(Math.abs(num));
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return parts.join(' ').trim();
}

export function paiseToWords(paise: number): string {
  const rupees = Math.floor(Math.abs(paise) / 100);
  const remPaise = Math.abs(paise) % 100;
  const rupeePart = `Rupees ${numberToIndianWords(rupees)}`;
  return remPaise ? `${rupeePart} and ${numberToIndianWords(remPaise)} Paise Only` : `${rupeePart} Only`;
}

export function encodeQrModules(value: string): { size: number; rects: Array<{ x: number; y: number }> } | null {
  try {
    const qr = QRCodeEncoder.encode(value, QRCodeDecoderErrorCorrectionLevel.M);
    const matrix = qr.getMatrix();
    const size = matrix.getWidth();
    const rects: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (matrix.get(x, y)) {
          rects.push({ x, y });
        }
      }
    }
    return { size, rects };
  } catch {
    return null;
  }
}

export function buildEstimateApprovalUrl(token: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  const origin =
    configured && /^https:\/\//i.test(configured)
      ? configured
      : typeof window !== 'undefined'
        ? window.location.origin
        : 'https://shreerammotors.in';
  const url = new URL('/estimate-approval', origin);
  url.hash = token;
  return url.toString();
}

export async function generatePdfBlobFromElement(element: HTMLElement): Promise<Blob> {
  const printable = element.cloneNode(true) as HTMLElement;
  printable.style.width = '720px';
  printable.style.backgroundColor = '#ffffff';
  try {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ format: 'a4', unit: 'mm' });
    await pdf.html(printable, {
      x: 0,
      y: 0,
      width: 186,
      windowWidth: 720,
      margin: [10, 12, 14, 12],
      autoPaging: 'text',
      html2canvas: { backgroundColor: '#ffffff' },
    });
    return pdf.output('blob');
  } finally {
    printable.remove();
  }
}

export function printA4Element(element: HTMLElement, documentTitle: string): boolean {
  const popup = window.open('', '_blank', 'popup');
  if (!popup) return false;
  popup.opener = null;
  popup.document.title = documentTitle;
  const style = popup.document.createElement('style');
  style.textContent = `
    @page {
      size: A4;
      margin: 10mm 10mm 14mm 10mm;
      @bottom-left {
        content: "Shree Ram Motors · Shantipuram, Phaphamau, Prayagraj";
        font-family: Arial, Helvetica, sans-serif;
        font-size: 8pt;
        color: #444444;
      }
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-family: Arial, Helvetica, sans-serif;
        font-size: 8pt;
        font-weight: 700;
        color: #222222;
      }
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111111; background: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    table.doc-shell { width: 100%; border-collapse: collapse; }
    table.doc-shell > thead.doc-repeat-header { display: table-header-group; }
    tr, .srm-avoid-break { break-inside: avoid; page-break-inside: avoid; }
    table.data-table { width: 100%; border-collapse: collapse; }
    table.data-table thead { display: table-header-group; }
  `;
  popup.document.head.append(style);
  popup.document.body.append(element.cloneNode(true));
  popup.focus();
  popup.print();
  return true;
}

export async function shareDocumentWithWhatsApp(params: {
  element: HTMLElement;
  filename: string;
  title: string;
  whatsappText: string;
  phone?: string;
}): Promise<'shared' | 'downloaded_and_opened'> {
  const blob = await generatePdfBlobFromElement(params.element);
  const file = new File([blob], params.filename, { type: 'application/pdf' });
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };
  if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
    await nav.share({
      files: [file],
      title: params.title,
      text: params.whatsappText,
    });
    return 'shared';
  }

  // Fallback: download PDF and open prefilled WhatsApp message
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = params.filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  const digits = (params.phone || '').replace(/\D/g, '').slice(-10);
  const phonePrefix = /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : '';
  window.open(
    `https://wa.me/${phonePrefix}?text=${encodeURIComponent(params.whatsappText)}`,
    '_blank',
    'noopener,noreferrer',
  );
  return 'downloaded_and_opened';
}
