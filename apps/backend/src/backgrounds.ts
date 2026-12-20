import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from './auth.js';
import { supabaseForUser } from './supabase.js';

/** El cliente comprime y valida antes de subir; esto es el límite duro. */
const MAX_IMAGE_CHARS = 900_000;
const IMAGE_DATA_URL =
  /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

const SaveBackgroundSchema = z.object({
  image: z.string().min(1).max(MAX_IMAGE_CHARS),
});

type BackgroundRow = {
  image_data: string;
  updated_at: string;
};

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
