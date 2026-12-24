import * as DocumentPicker from 'expo-document-picker';
import { MAX_PDF_BYTES, PDF_PICK_ERROR, type PickedPdf } from './pickStudyPlanPdf.types';

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      resolve(result.includes(',') ? result.slice(result.indexOf(',') + 1) : result);
    };
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(file);
  });
}

/** Selector de PDF para la web, sin permisos del navegador. */
export async function pickStudyPlanPdf(): Promise<PickedPdf | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', '.pdf'],
    base64: true,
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

  const base64 = asset.base64 ?? (asset.file ? await readFileAsBase64(asset.file) : '');
  if (!base64 || base64.length > 11_500_000) {
    throw new Error(PDF_PICK_ERROR);
  }

  return { fileName: asset.name, base64, size: asset.size ?? 0 };
}
