const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.82;
/**
 * Cada foto se guarda como data URL en AsyncStorage/localStorage (cuota web
 * de ~5 MB). Con hasta 3 fondos conviene que cada una quede liviana.
 */
const MAX_DATA_URL_LENGTH = 480_000;
const MIN_SIDE = 900;
const MIN_QUALITY = 0.55;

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

/**
 * Achica y comprime la foto antes de guardarla. Si el JPEG sigue siendo muy
 * grande, baja la calidad y después el tamaño.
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

/**
 * Abre el selector de archivos del navegador y devuelve la foto comprimida como
 * data URL JPEG. Debe llamarse desde un gesto del usuario (onPress).
 */
export function pickBackgroundImage(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);

    let settled = false;
    const cleanup = () => {
      input.removeEventListener('change', onChange);
      window.removeEventListener('focus', onFocus);
      input.remove();
    };
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback();
    };

    const onChange = () => {
      const file = input.files?.[0];
      if (!file) {
        finish(() => resolve(null));
        return;
      }
      prepareImage(file).then(
        (dataUrl) => finish(() => resolve(dataUrl)),
        (error: unknown) =>
          finish(() =>
            reject(error instanceof Error ? error : new Error('prepare_failed')),
          ),
      );
    };

    // Si el usuario cancela el diálogo, algunos navegadores no disparan
    // `cancel`; al recuperar el foco sin archivo elegido lo tomamos como cancelar.
    const onFocus = () => {
      window.setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          finish(() => resolve(null));
        }
      }, 450);
    };

    input.addEventListener('change', onChange);
    input.addEventListener('cancel', () => finish(() => resolve(null)));
    window.addEventListener('focus', onFocus, { once: true });
    input.click();
  });
}
