import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from './auth.js';
import { supabaseForUser } from './supabase.js';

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

type GoalRow = {
  id: string;
  kind: GoalKind;
  title: string;
  done: boolean;
  created_at: string;
};

function toGoal(row: GoalRow) {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    done: Boolean(row.done),
    createdAt: row.created_at,
  };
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

    return { goals: (data as GoalRow[]).map(toGoal) };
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

      return reply.status(201).send({ goal: toGoal(data as GoalRow) });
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

      const supabase = supabaseForUser(request.accessToken);
      const { data, error } = await supabase
        .from('goals')
        .update({ done: body.data.done })
        .eq('id', params.data.id)
        .eq('user_id', request.user.id)
        .select('*')
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return reply.status(404).send({ error: 'not_found' });
      }

      return { goal: toGoal(data as GoalRow) };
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
