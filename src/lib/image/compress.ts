import imageCompression from "browser-image-compression";

const OPTIONS = {
  maxSizeMB: 0.2, // ~200KB target
  maxWidthOrHeight: 1920,
  useWebWorker: true,
};

export async function compressImage(file: File): Promise<File> {
  // Small photos too: re-encoding is what drops the GPS position phones embed
  return imageCompression(file, OPTIONS);
}
