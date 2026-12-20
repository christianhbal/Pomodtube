import { z } from 'zod';

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Texto de una línea, acotado y sin caracteres de control. Las consultas a
 * Supabase usan parámetros (nunca SQL concatenado), pero validar el formato
 * también evita basura o payloads raros en la base.
 */
export function safeText(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), {
      message: 'invalid_characters',
    });
}

/** Igual que `safeText`, pero permite vacío (por ejemplo para borrar el nombre). */
export function safeOptionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), {
      message: 'invalid_characters',
    });
}

/** ID opaco del cliente (UUID o `timestamp-base36`): sin espacios ni símbolos. */
export function safeId() {
  return z.string().regex(SAFE_ID, { message: 'invalid_id' });
}
