const MAX_IMAGE_SIZE = 1024 * 1024;

function isDesktop() {
  return Boolean(
    typeof window !== "undefined" &&
      window.electronAPI?.isDesktop &&
      window.zktecoFingerprint
  );
}

function base64ToFile(base64, mimeType, filename) {
  const pure = base64.replace(/^data:[^;]+;base64,/, "");
  const binary = atob(pure);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], filename, { type: mimeType });
}

function detectImageType(base64) {
  const pure = base64.replace(/^data:[^;]+;base64,/, "");
  if (pure.startsWith("iVBOR")) return { mime: "image/png", ext: "png" };
  if (pure.startsWith("/9j/")) return { mime: "image/jpeg", ext: "jpg" };
  if (pure.startsWith("Qk")) return { mime: "image/bmp", ext: "bmp" };
  throw new Error("Unsupported fingerprint image format.");
}

/**
 * Captures the thumb 3 times (best scan is kept).
 * onProgress receives { step, total, state, quality? }
 * state: "waiting" | "captured" | "poor" | "lift"
 */
export async function captureZKTecoThumb({ scans = 3, onProgress } = {}) {
  if (!isDesktop()) {
    throw new Error(
      "Fingerprint scanning is only available in the CarsRent desktop app."
    );
  }

  let unsubscribe = null;
  if (typeof onProgress === "function" && window.zktecoFingerprint.onProgress) {
    unsubscribe = window.zktecoFingerprint.onProgress(onProgress);
  }

  let result;
  try {
    result = await window.zktecoFingerprint.capture({
      timeout: 15000,
      scans,
    });
  } finally {
    if (unsubscribe) unsubscribe();
  }

  if (!result?.success) {
    throw new Error(result?.message || "Fingerprint scan failed. Please try again.");
  }

  const base64 = result.imageBase64;
  const imageType = detectImageType(base64);
  let file;

  if (imageType.mime === "image/bmp") {
    const bmpFile = base64ToFile(base64, "image/bmp", "fingerprint.bmp");
    const bitmap = await createImageBitmap(bmpFile);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext("2d").drawImage(bitmap, 0, 0);
      const pngBlob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("BMP to PNG failed"))),
          "image/png"
        );
      });
      file = new File([pngBlob], `thumb-${Date.now()}.png`, { type: "image/png" });
    } finally {
      bitmap.close();
    }
  } else {
    file = base64ToFile(base64, imageType.mime, `thumb-${Date.now()}.${imageType.ext}`);
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Fingerprint image is larger than 1 MB. Please rescan.");
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Cannot read fingerprint image."));
    reader.readAsDataURL(file);
  });

  return {
    file,
    dataUrl,
    quality: Number(result.quality ?? 0),
    scans: Number(result.scans ?? 1),
  };
}

export async function checkZKTecoAvailable() {
  if (!isDesktop()) return false;
  try {
    const result = await window.zktecoFingerprint.status();
    return Boolean(result?.available);
  } catch {
    return false;
  }
}