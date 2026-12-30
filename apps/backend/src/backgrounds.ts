import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from './auth.js';
import { supabaseForUser } from './supabase.js';

/** El cliente comprime y valida antes de subir; esto es el límite duro. */
const MAX_IMAGE_CHARS = 900_000;
const IMAGE_DATA_URL =
  /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_APP_BACKGROUND_IMAGES = 3;

const SaveBackgroundSchema = z.object({
  image: z.string().min(1).max(MAX_IMAGE_CHARS),
});

const SaveAppBackgroundSchema = z.object({
  mode: z.enum(['default', 'custom']),
  images: z
    .array(z.string().min(1).max(MAX_IMAGE_CHARS))
    .max(MAX_APP_BACKGROUND_IMAGES),
});

type BackgroundRow = {
  image_data: string;
  updated_at: string;
};

type AppBackgroundMode = 'default' | 'custom';

type AppBackgroundRow = {
  mode: AppBackgroundMode;
  images: unknown;
  updated_at: string;
};

function toAppBackgroundMode(value: unknown): AppBackgroundMode {
  return value === 'custom' ? 'custom' : 'default';
}

function readAppBackgroundImages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(
      (image): image is string =>
        typeof image === 'string' && IMAGE_DATA_URL.test(image),
    )
    .slice(0, MAX_APP_BACKGROUND_IMAGES);
}

export async function focusBackgroundRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.get(
    '/focus-background',
    { preHandler: requireUser },
    async (request) => {
      const supabase = supabaseForUser(request.accessToken);
      const { data, error } = await supabase
        .from('focus_backgrounds')
        .select('image_data, updated_at')
        .eq('user_id', request.user.id)
        .maybeSingle();

      if (error) throw error;

      const row = data as BackgroundRow | null;

      return {
        image: row?.image_data ?? null,
        updatedAt: row?.updated_at ?? null,
      };
    },
  );

  app.post(
    '/focus-background',
    {
      preHandler: requireUser,
      // La ruta normal corta en 16 KB; una foto comprimida necesita más.
      bodyLimit: 1_500_000,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const result = SaveBackgroundSchema.safeParse(request.body);

      if (!result.success || !IMAGE_DATA_URL.test(result.data.image)) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const supabase = supabaseForUser(request.accessToken);
      const { data, error } = await supabase
        .from('focus_backgrounds')
        .upsert(
          {
            user_id: request.user.id,
            image_data: result.data.image,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' },
        )
        .select('image_data, updated_at')
        .single();

      if (error) throw error;

      const row = data as BackgroundRow;

      return reply.send({
        image: row.image_data,
        updatedAt: row.updated_at,
      });
    },
  );

  app.delete(
    '/focus-background',
    { preHandler: requireUser },
    async (request, reply) => {
      const supabase = supabaseForUser(request.accessToken);
      const { error } = await supabase
        .from('focus_backgrounds')
        .delete()
        .eq('user_id', request.user.id);

      if (error) throw error;

      return reply.status(204).send();
    },
  );
}

/**
 * Fondo de toda la app por usuario: `default` (las fotos de lluvia incluidas)
 * o `custom` con hasta 3 fotos propias que rotan cada minuto. Las imágenes de
 * un modo `default` se conservan para poder volver a `custom` sin resubirlas.
 */
export async function appBackgroundRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.get(
    '/app-background',
    { preHandler: requireUser },
    async (request) => {
      const supabase = supabaseForUser(request.accessToken);
      const { data, error } = await supabase
        .from('app_backgrounds')
        .select('mode, images, updated_at')
        .eq('user_id', request.user.id)
        .maybeSingle();

      if (error) throw error;

      const row = data as AppBackgroundRow | null;

      return {
        mode: toAppBackgroundMode(row?.mode),
        images: readAppBackgroundImages(row?.images),
        updatedAt: row?.updated_at ?? null,
      };
    },
  );

  app.post(
    '/app-background',
    {
      preHandler: requireUser,
      // Hasta 3 fotos comprimidas por el cliente.
      bodyLimit: 3_200_000,
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const result = SaveAppBackgroundSchema.safeParse(request.body);

      if (!result.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const { mode, images } = result.data;

      if (mode === 'custom' && images.length === 0) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      if (images.some((image) => !IMAGE_DATA_URL.test(image))) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const supabase = supabaseForUser(request.accessToken);
      const { data, error } = await supabase
        .from('app_backgrounds')
        .upsert(
          {
            user_id: request.user.id,
            mode,
            images,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' },
        )
        .select('mode, images, updated_at')
        .single();

      if (error) throw error;

      const row = data as AppBackgroundRow;

      return reply.send({
        mode: toAppBackgroundMode(row.mode),
        images: readAppBackgroundImages(row.images),
        updatedAt: row.updated_at,
      });
    },
  );
}
