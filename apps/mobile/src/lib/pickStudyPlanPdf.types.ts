export type PickedPdf = {
  fileName: string;
  base64: string;
  size: number;
};

export const MAX_PDF_BYTES = 8 * 1024 * 1024;

export const PDF_PICK_ERROR =
  'No pude leer ese archivo. Elegí un PDF de hasta 8 MB.';
