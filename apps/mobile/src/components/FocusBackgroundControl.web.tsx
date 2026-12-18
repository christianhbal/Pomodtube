import { createElement, useRef, useState, type ChangeEvent } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { glass, radius } from '../theme';
import type { FocusBackgroundControlProps } from './FocusBackgroundControl.types';

const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.82;
const MAX_DATA_URL_LENGTH = 850_000;
const MIN_SIDE = 900;
const MIN_QUALITY = 0.55;
const PROCESS_ERROR = 'No pude procesar esa imagen. Probá con una más liviana.';

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image_failed'));
    image.src = src;
  });
}

/**
 * Achica y comprime la foto antes de guardarla. Si el JPEG sigue siendo muy
 * grande para Supabase, baja la calidad y después el tamaño.
 */
async function prepareImage(file: File): Promise<string> {
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('not_an_image');
  }

  const original = await readAsDataUrl(file);
  const image = await loadImage(original);
  if (!image.width || !image.height) throw new Error('image_failed');

  let maxSide = MAX_SIDE;
  let quality = JPEG_QUALITY;
  let dataUrl = renderJpeg(image, maxSide, quality);

  while (
    dataUrl.length > MAX_DATA_URL_LENGTH &&
    (quality > MIN_QUALITY || maxSide > MIN_SIDE)
  ) {
    if (quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality - 0.06);
    } else {
      maxSide = Math.max(MIN_SIDE, Math.round(maxSide * 0.85));
    }
    dataUrl = renderJpeg(image, maxSide, quality);
  }

  if (
    !dataUrl.startsWith('data:image/') ||
    dataUrl.length > MAX_DATA_URL_LENGTH
  ) {
    throw new Error('image_too_large');
  }

  return dataUrl;
}

function renderJpeg(
  image: HTMLImageElement,
  maxSide: number,
  quality: number,
): string {
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas_failed');

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.fillStyle = '#0B1522';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  return canvas.toDataURL('image/jpeg', quality);
}

export function FocusBackgroundControl({
  image,
  onSave,
  onRemove,
  error,
  compact,
}: FocusBackgroundControlProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = () => {
    if (busy) return;
    setLocalError(null);
    inputRef.current?.click();
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    setBusy(true);
    setLocalError(null);

    prepareImage(file)
      .then((dataUrl) => onSave(dataUrl))
      .catch(() => setLocalError(PROCESS_ERROR))
      .finally(() => setBusy(false));
  };

  const remove = () => {
    if (busy) return;
    setLocalError(null);
    void onRemove();
  };

  const message = localError ?? error;

  return (
    <View style={styles.anchor} pointerEvents="box-none">
      <View style={styles.group}>
        <View style={compact ? styles.column : styles.row}>
          <Pressable
            onPress={choose}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={
              image ? 'Cambiar imagen de fondo' : 'Elegir imagen de fondo'
            }
            style={({ pressed }) => [
              styles.button,
              compact && styles.buttonCompact,
              (pressed || busy) && styles.buttonPressed,
            ]}
          >
            {busy ? (
              <ActivityIndicator color={glass.muted} size="small" />
            ) : (
              <Text style={[styles.buttonText, compact && styles.buttonIcon]}>
                {compact ? '🖼' : image ? 'Cambiar' : 'Fondo'}
              </Text>
            )}
          </Pressable>

          {image ? (
            <Pressable
              onPress={remove}
              accessibilityRole="button"
              accessibilityLabel="Quitar imagen de fondo"
              style={({ pressed }) => [
                styles.remove,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.removeText}>×</Text>
            </Pressable>
          ) : null}
        </View>

        {message ? (
          <Text style={styles.error} numberOfLines={2}>
            {message}
          </Text>
        ) : null}
      </View>

      {createElement('input', {
        ref: inputRef,
        type: 'file',
        accept: 'image/*',
        style: { display: 'none' },
        onChange: handleFile,
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    ...StyleSheet.absoluteFill,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 14,
    zIndex: 2,
  },
  group: {
    alignItems: 'flex-end',
    gap: 5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  column: {
    alignItems: 'center',
    gap: 6,
  },
  button: {
    height: 30,
    minWidth: 62,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.panelStrong,
    borderWidth: 1,
    borderColor: glass.border,
    opacity: 0.95,
  },
  buttonCompact: {
    width: 32,
    minWidth: 32,
    height: 32,
    paddingHorizontal: 0,
    borderRadius: 16,
    opacity: 0.9,
  },
  buttonPressed: {
    opacity: 0.65,
  },
  buttonText: {
    color: glass.textSoft,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  buttonIcon: {
    fontSize: 15,
    letterSpacing: 0,
  },
  remove: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.panelStrong,
    borderWidth: 1,
    borderColor: glass.border,
    opacity: 0.95,
  },
  removeText: {
    color: glass.danger,
    fontSize: 16,
    lineHeight: 18,
    fontWeight: '500',
  },
  error: {
    maxWidth: 150,
    color: glass.danger,
    fontSize: 10,
    lineHeight: 13,
    textAlign: 'right',
  },
});
