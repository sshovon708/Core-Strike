export const MAX_IMAGE_UPLOAD_BYTES = 100 * 1024;

export function isImageUploadSizeError(message: string) {
  return /maximum allowed size|exceeded the maximum/i.test(message);
}
