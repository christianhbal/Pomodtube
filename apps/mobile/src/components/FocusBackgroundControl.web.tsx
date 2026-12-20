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

function PhotoGlyph() {
  return (
    <View style={styles.photoGlyph}>
      <View style={styles.photoSun} />
      <View style={styles.photoHillBack} />
      <View style={styles.photoHill} />
    </View>
  );
}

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
  const label = image ? 'Cambiar fondo' : 'Elegir fondo';

  return (
    <View style={styles.anchor} pointerEvents="box-none">
      <View style={styles.group}>
        <View style={compact ? styles.column : styles.row}>
          <Pressable
            onPress={choose}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={({ pressed }) => [
              styles.button,
              image && styles.buttonWithPhoto,
              compact && styles.buttonCompact,
              (pressed || busy) && styles.buttonPressed,
            ]}
          >
            {busy ? (
              <ActivityIndicator color={glass.text} size="small" />
            ) : (
              <View style={styles.buttonContent}>
                <PhotoGlyph />
                {compact ? null : (
                  <Text style={styles.buttonText} numberOfLines={1}>
                    {label}
                  </Text>
                )}
              </View>
            )}
          </Pressable>

          {image ? (
            <Pressable
              onPress={remove}
              accessibilityRole="button"
              accessibilityLabel="Quitar imagen de fondo"
              style={({ pressed }) => [
                styles.remove,
                compact && styles.removeCompact,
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
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  column: {
    alignItems: 'center',
    gap: 6,
  },
  button: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 16, 28, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    shadowColor: '#000000',
    shadowOpacity: 0.32,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  buttonWithPhoto: {
    borderColor: 'rgba(169, 213, 255, 0.42)',
    backgroundColor: 'rgba(8, 21, 36, 0.84)',
  },
  buttonCompact: {
    width: 34,
    height: 34,
    paddingHorizontal: 0,
    borderRadius: 17,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  buttonPressed: {
    opacity: 0.68,
  },
  buttonText: {
    color: '#EDF6FF',
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  photoGlyph: {
    width: 17,
    height: 14,
    borderRadius: 3.2,
    borderWidth: 1.4,
    borderColor: 'rgba(213, 234, 255, 0.88)',
    backgroundColor: 'rgba(156, 203, 255, 0.12)',
    overflow: 'hidden',
  },
  photoSun: {
    position: 'absolute',
    top: 2.2,
    right: 2.4,
    width: 2.8,
    height: 2.8,
    borderRadius: 1.4,
    backgroundColor: '#CBE4FF',
  },
  photoHillBack: {
    position: 'absolute',
    left: 1,
    bottom: -0.5,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 6.4,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'rgba(156, 203, 255, 0.48)',
  },
  photoHill: {
    position: 'absolute',
    left: 5,
    bottom: -0.5,
    width: 0,
    height: 0,
    borderLeftWidth: 4.5,
    borderRightWidth: 4.5,
    borderBottomWidth: 5.4,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#A9D5FF',
  },
  remove: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 16, 28, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  removeCompact: {
    alignSelf: 'center',
  },
  removeText: {
    color: glass.danger,
    fontSize: 17,
    lineHeight: 18,
    fontWeight: '500',
    marginTop: -1,
  },
  error: {
    maxWidth: 180,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(7, 16, 28, 0.72)',
    color: glass.danger,
    fontSize: 10,
    lineHeight: 13,
    textAlign: 'right',
  },
});
