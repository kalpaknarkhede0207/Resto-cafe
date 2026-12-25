import QRCode from "qrcode";

export function buildUpiUri(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  note?: string;
}): string {
  const qs = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.payeeName.trim().slice(0, 50),
    am: params.amount.toFixed(2),
    cu: "INR",
    tn: (params.note ?? "Restaurant Bill").slice(0, 60),
  });
  return `upi://pay?${qs.toString()}`;
}

export async function generateQrDataUrl(text: string, width = 260): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 2,
    color: {
      dark: "#1C1917",
      light: "#FFFFFF",
    },
  });
}
