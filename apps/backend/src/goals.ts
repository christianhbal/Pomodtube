import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from './auth.js';
import { supabaseAdmin, supabaseForUser } from './supabase.js';

const GOAL_KINDS = ['goal', 'exam'] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

const CreateGoalSchema = z.object({
  kind: z.enum(GOAL_KINDS),
  title: z.string().trim().min(1).max(120),
});

const UpdateGoalSchema = z.object({
  done: z.boolean(),
});

const IdParamsSchema = z.object({ id: z.string().uuid() });

const DONE_METADATA_KEY = 'doneGoalIds';

type GoalRow = {
  id: string;
  kind: GoalKind;
  title: string;
  done?: boolean;
  created_at: string;
};

function toGoal(row: GoalRow, doneOverride?: boolean) {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    done: doneOverride ?? Boolean(row.done),
    createdAt: row.created_at,
  };
}

function readDoneIds(metadata: unknown): string[] {
  if (!metadata || typeof metadata !== 'object') return [];
  const raw = (metadata as Record<string, unknown>)[DONE_METADATA_KEY];
  return Array.isArray(raw)
    ? raw.filter((id): id is string => typeof id === 'string')
    : [];
}

/** Respaldo cuando la columna `goals.done` todavía no existe en Supabase. */
async function getDoneGoalIds(userId: string): Promise<Set<string>> {
  try {
    const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (error || !data.user) return new Set();
    return new Set(readDoneIds(data.user.user_metadata));
  } catch {
    return new Set();
  }
}

async function saveDoneGoalIds(
  userId: string,
  ids: Set<string>,
): Promise<void> {
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error || !data.user) throw error ?? new Error('user_not_found');

  const metadata = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  const { error: updateError } =
    await supabaseAdmin.auth.admin.updateUserById(userId, {
      user_metadata: {
        ...metadata,
        [DONE_METADATA_KEY]: [...ids],
      },
    });

  if (updateError) throw updateError;
}

function isMissingDoneColumn(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const detail = error as { code?: string; message?: string };
  return (
    detail.code === 'PGRST204' ||
    detail.code === '42703' ||
    Boolean(detail.message?.includes("'done' column"))
  );
}

export async function goalRoutes(app: FastifyInstance): Promise<void> {
  app.get('/goals', { preHandler: requireUser }, async (request) => {
    const supabase = supabaseForUser(request.accessToken);
    const { data, error } = await supabase
      .from('goals')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) throw error;

    const rows = (data ?? []) as GoalRow[];
    if (rows.length === 0) return { goals: [] };

    const hasDoneColumn = rows.some(
      (row) =>
        typeof row === 'object' &&
        row !== null &&
        Object.prototype.hasOwnProperty.call(row, 'done'),
    );
    const doneIds = hasDoneColumn
      ? null
      : await getDoneGoalIds(request.user.id);

    return {
      goals: rows.map((row) =>
        toGoal(row, hasDoneColumn ? undefined : (doneIds?.has(row.id) ?? false)),
      ),
    };
  });

  app.post(
    '/goals',
    { preHandler: requireUser },
    async (request, reply) => {
      const result = CreateGoalSchema.safeParse(request.body);

      if (!result.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const supabase = supabaseForUser(request.accessToken);
      const { data, error } = await supabase
        .from('goals')
        .insert({
          id: randomUUID(),
          user_id: request.user.id,
          kind: result.data.kind,
          title: result.data.title,
        })
        .select('*')
        .single();

      if (error) throw error;

      return reply.status(201).send({ goal: toGoal(data as GoalRow, false) });
    },
  );

  app.patch(
    '/goals/:id',
    { preHandler: requireUser },
    async (request, reply) => {
      const params = IdParamsSchema.safeParse(request.params);
      const body = UpdateGoalSchema.safeParse(request.body);

      if (!params.success || !body.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const goalId = params.data.id;
      const done = body.data.done;
      const supabase = supabaseForUser(request.accessToken);

      const { data, error } = await supabase
        .from('goals')
        .update({ done })
        .eq('id', goalId)
        .eq('user_id', request.user.id)
        .select('*')
        .maybeSingle();

      if (!error && data) {
        return { goal: toGoal(data as GoalRow, done) };
      }

      const columnMissing = error ? isMissingDoneColumn(error) : false;
      if (error && !columnMissing) throw error;

      // Sin la columna `done` (falta correr supabase-migration.sql) o si RLS
      // bloqueó el update, guardamos el estado en los metadatos del usuario.
      const { data: existing, error: existingError } = await supabase
        .from('goals')
        .select('*')
        .eq('id', goalId)
        .eq('user_id', request.user.id)
        .maybeSingle();

      if (existingError) throw existingError;
      if (!existing) return reply.status(404).send({ error: 'not_found' });

      const doneIds = await getDoneGoalIds(request.user.id);
      if (done) doneIds.add(goalId);
      else doneIds.delete(goalId);
      await saveDoneGoalIds(request.user.id, doneIds);

      return { goal: toGoal(existing as GoalRow, done) };
    },
  );

  app.delete(
    '/goals/:id',
    { preHandler: requireUser },
    async (request, reply) => {
      const params = IdParamsSchema.safeParse(request.params);

      if (!params.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const supabase = supabaseForUser(request.accessToken);
      const { error } = await supabase
        .from('goals')
        .delete()
        .eq('id', params.data.id)
        .eq('user_id', request.user.id);

      if (error) throw error;

      return reply.status(204).send();
    },
  );
}
