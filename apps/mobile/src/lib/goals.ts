import { AuthError, authedFetch } from './auth';

export type GoalKind = 'goal' | 'exam';

export type Goal = {
  id: string;
  kind: GoalKind;
  title: string;
  done: boolean;
  createdAt: string;
};

export async function fetchGoals(): Promise<Goal[]> {
  const response = await authedFetch('/v1/goals');

  if (!response.ok) {
    throw new AuthError('goals_failed', response.status);
  }

  const data = (await response
    .json()
    .catch(() => null)) as { goals?: Goal[] } | null;

  return (data?.goals ?? []).map((goal) => ({
    ...goal,
    done: Boolean(goal.done),
  }));
}

export async function createGoal(
  kind: GoalKind,
  title: string,
): Promise<Goal> {
  const response = await authedFetch('/v1/goals', {
    method: 'POST',
    body: JSON.stringify({ kind, title }),
  });

  if (!response.ok) {
    throw new AuthError('goal_failed', response.status);
  }

  const data = (await response
    .json()
    .catch(() => null)) as { goal?: Goal } | null;

  if (!data?.goal) {
    throw new AuthError('goal_failed', response.status);
  }

  return { ...data.goal, done: Boolean(data.goal.done) };
}

export async function setGoalDone(id: string, done: boolean): Promise<Goal> {
  const response = await authedFetch(`/v1/goals/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ done }),
  });

  if (!response.ok) {
    throw new AuthError('goal_failed', response.status);
  }

  const data = (await response
    .json()
    .catch(() => null)) as { goal?: Goal } | null;

  if (!data?.goal) {
    throw new AuthError('goal_failed', response.status);
  }

  return { ...data.goal, done: Boolean(data.goal.done) };
}

export async function deleteGoal(id: string): Promise<void> {
  const response = await authedFetch(`/v1/goals/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new AuthError('goal_failed', response.status);
  }
}
