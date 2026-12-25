import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { compressImage } from "@/lib/image/compress";
import { getFirebaseStorage } from "./config";
import type { LogPhoto, PhotoKind } from "@/types/maintenance";

/** Uploads an image and returns where it is plus a URL anyone in the garage can load. */
async function uploadImage(path: string, file: File): Promise<{ path: string; url: string }> {
  const image = await compressImage(file);
  const storageRef = ref(getFirebaseStorage(), path);
  await uploadBytes(storageRef, image, { contentType: image.type || "image/jpeg" });
  return { path, url: await getDownloadURL(storageRef) };
}

export async function uploadLogPhoto(
  garageId: string,
  vehicleId: string,
  visitId: string,
  kind: PhotoKind,
  file: File
): Promise<LogPhoto> {
  // Unique, so photos added in a later edit never replace the first ones
  const name = `${crypto.randomUUID().slice(0, 8)}-${kind}.jpg`;
  return { ...(await uploadImage(`fleets/${garageId}/vehicles/${vehicleId}/logs/${visitId}/${name}`, file)), kind };
}

export function uploadVehiclePhoto(garageId: string, vehicleId: string, file: File) {
  return uploadImage(`fleets/${garageId}/vehicles/${vehicleId}/photo`, file);
}

export async function getFileURL(path: string): Promise<string> {
  return getDownloadURL(ref(getFirebaseStorage(), path));
}

export async function deleteFile(path: string): Promise<void> {
  return deleteObject(ref(getFirebaseStorage(), path));
}
