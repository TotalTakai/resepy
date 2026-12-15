// All photo storage goes through this module, so the backend can move (e.g. to Cloudflare R2)
// without touching screens. Photos are re-encoded on device, which also strips EXIF data
// such as GPS location, and uploaded in 3 sizes to a private bucket.
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { newId } from './id';
import { PHOTO_BUCKET, supabase } from './supabase';

export const PHOTO_SIZES = { thumb: 300, card: 800, full: 1600 } as const;
export type PhotoSize = keyof typeof PHOTO_SIZES;

/** A photo is either already uploaded (`path`) or picked locally and waiting for upload (`localUri`). */
export type PhotoRef = { path: string } | { localUri: string };

export async function pickPhoto(source: 'library' | 'camera'): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.9,
    allowsEditing: false,
    exif: false,
  };
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
    const res = await ImagePicker.launchCameraAsync(options);
    return res.canceled ? null : res.assets[0].uri;
  }
  const res = await ImagePicker.launchImageLibraryAsync(options);
  return res.canceled ? null : res.assets[0].uri;
}

async function resizeTo(uri: string, maxSide: number): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  const probe = await ctx.renderAsync();
  const { width, height } = probe;
  if (Math.max(width, height) > maxSide) {
    ctx.resize(width >= height ? { width: maxSide } : { height: maxSide });
  }
  const image = await ctx.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
  return result.uri;
}

const sizedPath = (base: string, size: PhotoSize) => `${base}_${PHOTO_SIZES[size]}.jpg`;

/**
 * Resizes and uploads a local photo. Returns the base storage path, which is what recipes store.
 * Path layout: <userId>/<recipeId>/<photoId>, with _300/_800/_1600.jpg files beside it.
 */
export async function uploadPhoto(localUri: string, userId: string, recipeId: string): Promise<string> {
  const base = `${userId}/${recipeId}/${newId()}`;
  for (const size of Object.keys(PHOTO_SIZES) as PhotoSize[]) {
    const resized = await resizeTo(localUri, PHOTO_SIZES[size]);
    const bytes = await new File(resized).arrayBuffer();
    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(sizedPath(base, size), bytes, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
  }
  return base;
}

/**
 * Copies photos (all 3 sizes) into <userId>/<recipeId>/. Returns old base path to new base path.
 * On failure, removes what it already copied and throws.
 */
export async function copyPhotos(bases: string[], userId: string, recipeId: string): Promise<Map<string, string>> {
  const moved = new Map<string, string>();
  try {
    for (const from of new Set(bases)) {
      const to = `${userId}/${recipeId}/${newId()}`;
      for (const size of Object.keys(PHOTO_SIZES) as PhotoSize[]) {
        const { error } = await supabase.storage.from(PHOTO_BUCKET).copy(sizedPath(from, size), sizedPath(to, size));
        if (error) throw error;
      }
      moved.set(from, to);
    }
  } catch (e) {
    await deletePhotos([...moved.values()]).catch(() => undefined);
    throw e;
  }
  return moved;
}

/** True when a photo is stored in this recipe's own folder, so this recipe may delete it. */
export const ownsPhoto = (base: string, userId: string, recipeId: string) => base.startsWith(`${userId}/${recipeId}/`);

export async function deletePhotos(bases: string[]) {
  if (bases.length === 0) return;
  const paths = bases.flatMap((b) => (Object.keys(PHOTO_SIZES) as PhotoSize[]).map((s) => sizedPath(b, s)));
  await supabase.storage.from(PHOTO_BUCKET).remove(paths);
}

// Signed URLs are cached until shortly before they expire.
const TTL_SECONDS = 60 * 60 * 24;
const cache = new Map<string, { url: string; expires: number }>();

export async function photoUrl(base: string, size: PhotoSize = 'card'): Promise<string | null> {
  const key = sizedPath(base, size);
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(key, TTL_SECONDS);
  if (error || !data) return null;
  cache.set(key, { url: data.signedUrl, expires: Date.now() + (TTL_SECONDS - 300) * 1000 });
  return data.signedUrl;
}
