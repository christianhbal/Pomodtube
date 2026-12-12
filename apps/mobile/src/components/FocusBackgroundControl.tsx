import type { ComponentType } from 'react';
import type { FocusBackgroundControlProps } from './FocusBackgroundControl.types';

/**
 * El selector abre la galería del navegador, así que por ahora vive en la
 * versión web. En la app nativa haría falta un módulo de imágenes.
 */
export const FocusBackgroundControl: ComponentType<
  FocusBackgroundControlProps
> = () => null;
