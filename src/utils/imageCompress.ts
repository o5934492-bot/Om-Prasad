export async function compressImageFile(
  file: File,
  maxDimension = 1024,
  quality = 0.82,
): Promise<{ base64: string; mimeType: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WEBP).');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image is larger than 12 MB. Please choose a smaller photograph.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported or corrupted image format.'));
    el.src = rawDataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { base64: rawDataUrl, mimeType: file.type || 'image/jpeg' };
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  const compressedUrl = canvas.toDataURL('image/jpeg', quality);
  return { base64: compressedUrl, mimeType: 'image/jpeg' };
}
