import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { MAX_PDF_BYTES, PDF_PICK_ERROR, type PickedPdf } from './pickStudyPlanPdf.types';

export { MAX_PDF_BYTES, PDF_PICK_ERROR };
export type { PickedPdf };

/**
 * Selector nativo de PDF (Android / iOS). No pide permisos extra: usa el
 * selector del sistema y lee el archivo copiado al caché con expo-file-system.
 */
export async function pickStudyPlanPdf(): Promise<PickedPdf | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', '.pdf'],
    copyToCacheDirectory: true,
    base64: false,
  });

  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;

  const isPdf =
    asset.mimeType === 'application/pdf' ||
    asset.name.toLowerCase().endsWith('.pdf');
  if (!isPdf || (asset.size !== undefined && asset.size > MAX_PDF_BYTES)) {
    throw new Error(PDF_PICK_ERROR);
  }

  const base64 = await new File(asset.uri).base64();
  if (!base64 || base64.length > 11_500_000) {
    throw new Error(PDF_PICK_ERROR);
  }

  return { fileName: asset.name, base64, size: asset.size ?? 0 };
}
