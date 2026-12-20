import type { User } from '@supabase/supabase-js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from './auth.js';
import { supabaseAdmin } from './supabase.js';
import { updateUserMetadata } from './userMetadata.js';
import { safeOptionalText } from './validation.js';

const PatchAccountSchema = z
  .object({
    displayName: safeOptionalText(60).optional(),
    email: z.string().trim().email().max(254).optional(),
    password: z.string().min(8).max(128).optional(),
  })
  .refine(
    (value) =>
      value.displayName !== undefined ||
      value.email !== undefined ||
      value.password !== undefined,
    { message: 'no_changes' },
  );

function displayNameOf(user: User): string {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  return typeof metadata.displayName === 'string' ? metadata.displayName : '';
}

function accountOf(user: User) {
  return {
    id: user.id,
    email: user.email,
    displayName: displayNameOf(user),
  };
}

export async function accountRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/account',
    {
      preHandler: requireUser,
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const { data, error } = await supabaseAdmin.auth.admin.getUserById(
        request.user.id,
      );

      if (error || !data.user) {
        return reply.status(404).send({ error: 'account_not_found' });
      }

      return { user: accountOf(data.user) };
    },
  );

  app.patch(
    '/account',
    {
      preHandler: requireUser,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const result = PatchAccountSchema.safeParse(request.body);

      if (!result.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const changes = result.data;

      if (changes.email !== undefined || changes.password !== undefined) {
        const attributes: {
          email?: string;
          password?: string;
          email_confirm?: boolean;
        } = {};

        if (changes.email !== undefined) {
          attributes.email = changes.email.toLowerCase();
          attributes.email_confirm = true;
        }
        if (changes.password !== undefined) {
          attributes.password = changes.password;
        }

        const { error } = await supabaseAdmin.auth.admin.updateUserById(
          request.user.id,
          attributes,
        );

        if (error) {
          const emailTaken =
            error.code === 'email_exists' ||
            error.code === 'email_taken' ||
            /already.*(registered|exists)|email.*exists/i.test(error.message ?? '');

          return reply
            .status(emailTaken ? 409 : 400)
            .send({ error: emailTaken ? 'email_taken' : 'update_failed' });
        }
      }

      if (changes.displayName !== undefined) {
        try {
          await updateUserMetadata(request.user.id, (metadata) => ({
            ...metadata,
            displayName: changes.displayName,
          }));
        } catch {
          return reply.status(500).send({ error: 'update_failed' });
        }
      }

      const { data, error } = await supabaseAdmin.auth.admin.getUserById(
        request.user.id,
      );

      if (error || !data.user) {
        return reply.status(404).send({ error: 'account_not_found' });
      }

      return { user: accountOf(data.user) };
    },
  );

  app.delete(
    '/account',
    {
      preHandler: requireUser,
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const { error } = await supabaseAdmin.auth.admin.deleteUser(
        request.user.id,
      );

      if (error) {
        return reply.status(500).send({ error: 'delete_failed' });
      }

      return reply.status(204).send();
    },
  );
}
