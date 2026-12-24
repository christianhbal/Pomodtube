import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from './auth.js';
import { extractPdfContent, pdfTextFromContent } from './pdfText.js';
import { analyzeStudyPlan, type StudyPlan } from './studyPlanAi.js';
import { supabaseForUser } from './supabase.js';

const MAX_BASE64_CHARS = 10_000_000;

const ParsePdfSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  pdfBase64: z.string().min(20).max(MAX_BASE64_CHARS),
});

const SubjectSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().trim().min(1).max(140),
  code: z.string().trim().max(40).optional(),
  status: z.enum(['pending', 'in_progress', 'done']),
});

const SemesterSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().trim().min(1).max(80),
  subjects: z.array(SubjectSchema).max(120),
});

const YearSchema = z.object({
  id: z.string().min(1).max(120),
  number: z.coerce.number().int().min(1).max(15),
  name: z.string().trim().min(1).max(80),
  semesters: z.array(SemesterSchema).max(6),
});

const SavePlanSchema = z.object({
  title: z.string().trim().min(1).max(140),
  sourceName: z.string().trim().max(180).optional(),
  years: z.array(YearSchema).max(15),
});

type PlanRow = {
  title: string;
  source_name: string | null;
  plan: unknown;
  updated_at: string;
};

type StoredStudyPlan = {
  title: string;
  sourceName: string | null;
  plan: StudyPlan;
  updatedAt: string | null;
};

function toStored(row: PlanRow | null): StoredStudyPlan {
  const parsed = SavePlanSchema.safeParse(row?.plan);
  const fallback: StudyPlan = { title: row?.title ?? 'Plan de estudios', years: [] };
  const plan: StudyPlan = parsed.success
    ? { title: parsed.data.title, years: parsed.data.years }
    : fallback;

  return {
    title: row?.title ?? plan.title,
    sourceName: row?.source_name ?? null,
    plan,
    updatedAt: row?.updated_at ?? null,
  };
}

async function loadPlan(
  accessToken: string,
  userId: string,
): Promise<StoredStudyPlan | null> {
  const supabase = supabaseForUser(accessToken);
  const { data, error } = await supabase
    .from('study_plans')
    .select('title, source_name, plan, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data ? toStored(data as PlanRow) : null;
}

async function savePlan(
  accessToken: string,
  userId: string,
  plan: StudyPlan,
  sourceName: string | null,
): Promise<StoredStudyPlan> {
  const supabase = supabaseForUser(accessToken);
  const { data, error } = await supabase
    .from('study_plans')
    .upsert(
      {
        user_id: userId,
        title: plan.title,
        source_name: sourceName,
        plan,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('title, source_name, plan, updated_at')
    .single();

  if (error) throw error;
  return toStored(data as PlanRow);
}

function decodePdfPayload(value: string): Buffer {
  const base64 = value.replace(/^data:application\/pdf;base64,/i, '').replace(/\s+/g, '');
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length < 8 || buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new Error('invalid_pdf');
  }
  return buffer;
}

export async function studyPlanRoutes(app: FastifyInstance): Promise<void> {
  app.get('/study-plan', { preHandler: requireUser }, async (request, reply) => {
    try {
      const stored = await loadPlan(request.accessToken, request.user.id);
      return { plan: stored?.plan ?? null, sourceName: stored?.sourceName ?? null, updatedAt: stored?.updatedAt ?? null };
    } catch {
      // Si todavía no se corrió la migración, el cliente usa su caché local.
      return reply.status(404).send({ error: 'study_plan_unavailable' });
    }
  });

  app.post(
    '/study-plan/parse',
    {
      preHandler: requireUser,
      bodyLimit: 14_000_000,
      config: { rateLimit: { max: 8, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = ParsePdfSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      let content;
      let text: string;
      try {
        const buffer = decodePdfPayload(parsed.data.pdfBase64);
        content = extractPdfContent(buffer);
        text = pdfTextFromContent(content);
      } catch {
        return reply.status(400).send({ error: 'invalid_pdf' });
      }

      const result = await analyzeStudyPlan(content, text, parsed.data.fileName);
      const stored = await savePlan(
        request.accessToken,
        request.user.id,
        result.plan,
        parsed.data.fileName.slice(0, 180),
      ).catch(() => null);

      return {
        plan: result.plan,
        sourceName: parsed.data.fileName.slice(0, 180),
        subjectsFound: result.subjectsFound,
        engine: result.engine,
        notice: result.notice,
        savedRemotely: Boolean(stored),
        updatedAt: stored?.updatedAt ?? null,
      };
    },
  );

  app.put(
    '/study-plan',
    {
      preHandler: requireUser,
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = SavePlanSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      const plan: StudyPlan = {
        title: parsed.data.title,
        years: parsed.data.years,
      };

      const stored = await savePlan(
        request.accessToken,
        request.user.id,
        plan,
        parsed.data.sourceName ?? null,
      ).catch(() => null);

      if (!stored) {
        return reply.status(503).send({ error: 'study_plan_unavailable' });
      }

      return stored;
    },
  );

  app.delete('/study-plan', { preHandler: requireUser }, async (request, reply) => {
    const supabase = supabaseForUser(request.accessToken);
    const { error } = await supabase
      .from('study_plans')
      .delete()
      .eq('user_id', request.user.id);

    if (error) {
      return reply.status(503).send({ error: 'study_plan_unavailable' });
    }

    return reply.status(204).send();
  });
}
