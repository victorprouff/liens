import QRCode from "qrcode";

const QR_OPTIONS = { errorCorrectionLevel: "M" as const, margin: 2, color: { dark: "#111827", light: "#ffffff" } };

/** QR code of `url` as an SVG string (scales without loss, best for print). */
export function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { ...QR_OPTIONS, type: "svg" });
}

/** QR code of `url` as a 1024 px PNG data URL (for apps that don't take SVG). */
export function qrPngDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, { ...QR_OPTIONS, width: 1024 });
}
