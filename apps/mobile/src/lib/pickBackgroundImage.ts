import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.82;
/** Misma cuota que en web: cada fondo queda liviano para AsyncStorage. */
const MAX_DATA_URL_LENGTH = 480_000;
const MIN_SIDE = 900;
const MIN_QUALITY = 0.55;

async function renderJpeg(
  uri: string,
  maxSide: number,
  quality: number,
): Promise<string | null> {
  const context = ImageManipulator.manipulate(uri, {
    maxWidth: maxSide,
    maxHeight: maxSide,
  });
  const image = await context.renderAsync();
  const result = await image.saveAsync({
    compress: quality,
    format: SaveFormat.JPEG,
    base64: true,
  });

  return result.base64 ? `data:image/jpeg;base64,${result.base64}` : null;
}

/**
 * Abre la galería del dispositivo y devuelve la foto comprimida como data URL
 * JPEG. Redimensiona y reintenta con menos calidad/tamaño hasta que entra en
 * el límite que acepta el backend.
 */
export async function pickBackgroundImage(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 1,
  });

  if (result.canceled || result.assets.length === 0) return null;

  const uri = result.assets[0]?.uri;
  if (!uri) throw new Error('image_failed');

  let maxSide = MAX_SIDE;
  let quality = JPEG_QUALITY;
  let dataUrl = await renderJpeg(uri, maxSide, quality);
  if (!dataUrl) throw new Error('encode_failed');

  while (
    dataUrl.length > MAX_DATA_URL_LENGTH &&
    (quality > MIN_QUALITY || maxSide > MIN_SIDE)
  ) {
    if (quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality - 0.06);
    } else {
      maxSide = Math.max(MIN_SIDE, Math.round(maxSide * 0.85));
    }
    dataUrl = await renderJpeg(uri, maxSide, quality);
    if (!dataUrl) throw new Error('encode_failed');
  }

  if (!dataUrl.startsWith('data:image/') || dataUrl.length > MAX_DATA_URL_LENGTH) {
    throw new Error('image_too_large');
  }

  return dataUrl;
}
