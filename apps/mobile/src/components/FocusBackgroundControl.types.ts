export type FocusBackgroundControlProps = {
  /** Data URL de la imagen guardada, o null si todavía no hay fondo. */
  image: string | null;
  /** Recibe una data URL ya comprimida y la persiste. */
  onSave: (dataUrl: string) => Promise<void>;
  onRemove: () => Promise<void>;
  /** Error de guardado que viene del hook. */
  error: string | null;
  /** En pantallas angostas, el botón se vuelve un ícono. */
  compact: boolean;
};
