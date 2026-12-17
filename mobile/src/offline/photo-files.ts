import { Directory, File, Paths } from "expo-file-system";
import type { PhotoFiles } from "./types";

/**
 * Proof photos are copied out of the camera's temporary cache into the app's document
 * directory, so a photo taken offline survives until it has been uploaded.
 */
function photoDirectory(): Directory {
  const directory = new Directory(Paths.document, "scan-photos");
  if (!directory.exists) directory.create({ intermediates: true });
  return directory;
}

/** Copies a temporary camera image into permanent app storage; returns its new URI. */
export async function persistPhoto(scanId: string, tempUri: string): Promise<string> {
  const destination = new File(photoDirectory(), `${scanId}.jpg`);
  await new File(tempUri).copy(destination, { overwrite: true });
  return destination.uri;
}

export const photoFiles: PhotoFiles = {
  exists(path) {
    return new File(path).exists;
  },
  remove(path) {
    const file = new File(path);
    if (file.exists) file.delete();
  },
};
