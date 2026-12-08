const MAX_TARGET_DATAURL_CHARS = 350_000; // ~260 KB decoded, safely below Firestore 1 MiB doc cap

export async function compressImageFile(
  file: File,
  maxDimension = 800,
  quality = 0.72
): Promise<string> {
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  const encode = (dim: number, q: number): string => {
    let { width, height } = img;
    if (width > dim || height > dim) {
      if (width >= height) {
        height = Math.round((height * dim) / width);
        width = dim;
      } else {
        width = Math.round((width * dim) / height);
        height = dim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas context unavailable for image compression');
    }

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Prefer WebP for smaller Firestore footprint; fallback to JPEG
    const webp = canvas.toDataURL('image/webp', q);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', q);
  };

  // Adaptive quality & dimension step-down to guarantee Firestore-safe size
  const attempts: [number, number][] = [
    [maxDimension, quality],
    [maxDimension, Math.min(quality, 0.52)],
    [Math.min(maxDimension, 600), 0.45],
    [480, 0.4],
  ];

  let best = '';
  for (const [dim, q] of attempts) {
    best = encode(dim, q);
    if (best.length <= MAX_TARGET_DATAURL_CHARS) {
      return best;
    }
  }

  return best;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });
}
