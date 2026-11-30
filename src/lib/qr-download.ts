/** Browser only: downloads a QR code of `url` (to print on a receipt, a table card or a flyer). */
export async function downloadQr(url: string, format: "svg" | "png", filename: string) {
  const QRCode = (await import("qrcode")).default;
  const opts = { errorCorrectionLevel: "M" as const, margin: 2, color: { dark: "#111827", light: "#ffffff" } };
  const href = format === "svg"
    ? URL.createObjectURL(new Blob([await QRCode.toString(url, { ...opts, type: "svg" })], { type: "image/svg+xml" }))
    : await QRCode.toDataURL(url, { ...opts, width: 1024 });
  const a = document.createElement("a");
  a.href = href;
  a.download = `${filename}.${format}`;
  a.click();
  if (format === "svg") setTimeout(() => URL.revokeObjectURL(href), 1000);
}
