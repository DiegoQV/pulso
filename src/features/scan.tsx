import { useRef, useState } from "react";
import { ScanBarcode, ScanQrCode } from "lucide-react";
import { Button } from "@/components/ui";
import { validImei } from "@/domain/dictation";
import type { Data } from "@/domain/model";

async function decode(file: File, qr: boolean) {
  const {
    BinaryBitmap,
    HybridBinarizer,
    RGBLuminanceSource,
    MultiFormatReader,
    DecodeHintType,
    BarcodeFormat,
  } = await import("@zxing/library");
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
  const width = (canvas.width = Math.round(img.width * scale));
  const height = (canvas.height = Math.round(img.height * scale));
  const ctx = canvas.getContext("2d")!;
  try {
    ctx.drawImage(img, 0, 0, width, height);
  } finally {
    img.close();
  }
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const luma = new Uint8ClampedArray(width * height);
  for (let i = 0; i < luma.length; i++) {
    luma[i] = (rgba[4 * i] + 2 * rgba[4 * i + 1] + rgba[4 * i + 2]) >> 2;
  }
  const reader = new MultiFormatReader();
  const formats = qr
    ? [BarcodeFormat.QR_CODE]
    : [
        BarcodeFormat.CODE_128,
        BarcodeFormat.CODE_39,
        BarcodeFormat.ITF,
        BarcodeFormat.QR_CODE,
      ];
  const hints = new Map<import("@zxing/library").DecodeHintType, unknown>();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, formats);
  hints.set(DecodeHintType.TRY_HARDER, true);
  const source = new RGBLuminanceSource(luma, width, height);
  return reader
    .decode(new BinaryBitmap(new HybridBinarizer(source)), hints)
    .getText()
    .trim();
}

export function scanOrder(
  value: string,
  orders: Data["orders"],
  origin: string,
) {
  if (/^OT-\d+$/.test(value)) return orders.find((o) => o.id === value);
  if (!value.startsWith(origin + "/seguimiento#")) return;
  const token = value.slice((origin + "/seguimiento#").length);
  return (
    token && orders.find((o) => o.token === token && o.expires > Date.now())
  );
}

export function PhotoScan({
  orders,
  onRead,
  disabled,
}: {
  orders?: Data["orders"];
  onRead: (v: string) => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [message, tell] = useState("");
  const [busy, wait] = useState(false);
  async function read(file: File) {
    wait(true);
    tell("");
    try {
      const value = await decode(file, !!orders);
      if (orders) {
        const order = scanOrder(value, orders, location.origin);
        if (!order)
          return tell(
            "Este QR no corresponde a una orden disponible. Busca su código OT.",
          );
        onRead(order.id);
      } else {
        const serial = value
          .replace(/^imei\s*[:\-]?\s*/i, "")
          .replace(/[\s-]/g, "");
        if (!validImei(serial))
          return tell(
            "El código no contiene un IMEI válido. Revisa los 15 dígitos.",
          );
        onRead(serial);
        tell("IMEI leído. Verifica que coincida con la etiqueta.");
      }
    } catch {
      tell(
        orders
          ? "Acerca la cámara al QR de la constancia o busca la orden por código."
          : "Fotografía un solo código de barras horizontal o escribe el IMEI.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="photo-scan">
      <input
        hidden
        type="file"
        accept="image/*"
        capture="environment"
        ref={input}
        aria-label={orders ? "Foto del QR" : "Foto del código de barras"}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void read(file);
        }}
      />
      <Button
        disabled={busy || disabled}
        onClick={() => input.current?.click()}
      >
        {orders ? <ScanQrCode /> : <ScanBarcode />}
        {busy ? "Leyendo…" : orders ? "Leer QR de la orden" : "Escanear IMEI"}
      </Button>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
