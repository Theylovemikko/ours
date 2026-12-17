'use client';
import imageCompression from 'browser-image-compression';

/** Shrinks any phone photo to a JPEG of at most 1600 px on the long side. */
export async function compressPhoto(file: File): Promise<Blob> {
  return imageCompression(file, { maxWidthOrHeight: 1600, maxSizeMB: 0.9, fileType: 'image/jpeg', initialQuality: 0.85, useWebWorker: true });
}
