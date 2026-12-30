import type { Session, User } from '@supabase/supabase-js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { getDisplayName, saveDisplayName } from './profiles.js';
import { supabaseAdmin, supabaseAuth } from './supabase.js';
import { safeOptionalText } from './validation.js';

declare module 'fastify' {
  interface FastifyRequest {
    user: { id: string; email?: string; displayName?: string };
    accessToken: string;
  }
}

const CredentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
});

const RegisterSchema = CredentialsSchema.extend({
  displayName: safeOptionalText(60).optional(),
});

const RefreshSchema = z.object({
  refreshToken: z.string().min(1).max(2048),
});

function displayNameOf(user: User): string {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  return typeof metadata.displayName === 'string' ? metadata.displayName : '';
}

async function authResponse(session: Session, user: User) {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at,
    user: {
      id: user.id,
      email: user.email,
      displayName: (await getDisplayName(user.id)) || displayNameOf(user),
    },
  };
}

/**
 * Valida el JWT de Supabase y deja el usuario en el request.
 * Las rutas privadas usan esto como preHandler.
 */
export async function requireUser(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const header = request.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    await reply.status(401).send({ error: 'unauthorized' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  const { data, error } = await supabaseAuth.auth.getUser(token);

  if (error || !data.user) {
    await reply.status(401).send({ error: 'unauthorized' });
    return;
  }

  request.user = {
    id: data.user.id,
    email: data.user.email,
    displayName: displayNameOf(data.user) || (await getDisplayName(data.user.id)),
  };
  request.accessToken = token;
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/register',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const result = RegisterSchema.safeParse(request.body);

      if (!result.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const email = result.data.email.toLowerCase();
      const displayName = result.data.displayName ?? '';

      const { error: createError } =
        await supabaseAdmin.auth.admin.createUser({
          email,
          password: result.data.password,
          email_confirm: true,
          user_metadata: displayName ? { displayName } : {},
        });

      if (createError) {
        const taken =
          createError.code === 'email_exists' || createError.status === 422;
        return reply
          .status(taken ? 409 : 400)
          .send({ error: taken ? 'email_taken' : 'register_failed' });
      }

      const { data: login, error: loginError } =
        await supabaseAuth.auth.signInWithPassword({
          email,
          password: result.data.password,
        });

      if (loginError || !login.session || !login.user) {
        return reply.status(500).send({ error: 'register_failed' });
      }

      try {
        await saveDisplayName(login.user.id, displayName);
      } catch (cause) {
        // El usuario ya fue creado: el nombre queda en user_metadata y se
        // sincroniza a public.profiles cuando se guarde el perfil.
        console.warn('[register] no se pudo guardar el perfil:', cause);
      }

      return reply
        .status(201)
        .send(await authResponse(login.session, login.user));
    },
  );

  app.post(
    '/login',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const result = CredentialsSchema.safeParse(request.body);

      if (!result.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const { data, error } = await supabaseAuth.auth.signInWithPassword({
        email: result.data.email.toLowerCase(),
        password: result.data.password,
      });

      if (error || !data.session || !data.user) {
        return reply.status(401).send({ error: 'invalid_credentials' });
      }

      return await authResponse(data.session, data.user);
    },
  );

  app.get(
    '/me',
    { preHandler: requireUser },
    async (request) => ({ user: request.user }),
  );

  app.post(
    '/refresh',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const result = RefreshSchema.safeParse(request.body);

      if (!result.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const { data, error } = await supabaseAuth.auth.refreshSession({
        refresh_token: result.data.refreshToken,
      });

      if (error || !data.session || !data.user) {
        return reply.status(401).send({ error: 'invalid_refresh_token' });
      }

      return await authResponse(data.session, data.user);
    },
  );
}
