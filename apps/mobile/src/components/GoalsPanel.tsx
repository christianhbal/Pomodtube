import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  createGoal,
  deleteGoal,
  fetchGoals,
  setGoalDone,
  type Goal,
  type GoalKind,
} from '../lib/goals';
import { glass, radius } from '../theme';

const COLUMNS: {
  kind: GoalKind;
  title: string;
  placeholder: string;
}[] = [
  { kind: 'goal', title: 'Objetivos', placeholder: 'Nuevo objetivo' },
  {
    kind: 'exam',
    title: 'Parciales y recuperatorios',
    placeholder: 'Parcial o recuperatorio',
  },
];

export function GoalsPanel() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [drafts, setDrafts] = useState<Record<GoalKind, string>>({
    goal: '',
    exam: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingToggle = useRef(new Set<string>());

  useEffect(() => {
    let cancelled = false;

    fetchGoals()
      .then((list) => {
        if (!cancelled) setGoals(list);
      })
      .catch(() => {
        if (!cancelled) setError('No pude cargar tus objetivos.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const add = useCallback(
    async (kind: GoalKind) => {
      const title = drafts[kind].trim();
      if (!title || saving) return;

      setSaving(true);
      setError(null);

      try {
        const goal = await createGoal(kind, title);
        setGoals((current) => [goal, ...current]);
        setDrafts((current) => ({ ...current, [kind]: '' }));
      } catch {
        setError('No pude guardar. Probá de nuevo.');
      } finally {
        setSaving(false);
      }
    },
    [drafts, saving],
  );

  const remove = useCallback(
    async (goal: Goal) => {
      const previous = goals;
      setError(null);
      setGoals((current) => current.filter((item) => item.id !== goal.id));

      try {
        await deleteGoal(goal.id);
      } catch {
        setGoals(previous);
        setError('No pude quitar. Probá de nuevo.');
      }
    },
    [goals],
  );

  const toggle = useCallback(async (goal: Goal) => {
    if (pendingToggle.current.has(goal.id)) return;
    pendingToggle.current.add(goal.id);

    const nextDone = !goal.done;
    setError(null);
    setGoals((current) =>
      current.map((item) =>
        item.id === goal.id ? { ...item, done: nextDone } : item,
      ),
    );

    try {
      const updated = await setGoalDone(goal.id, nextDone);
      setGoals((current) =>
        current.map((item) =>
          item.id === goal.id ? { ...item, done: updated.done } : item,
        ),
      );
    } catch {
      setGoals((current) =>
        current.map((item) =>
          item.id === goal.id ? { ...item, done: goal.done } : item,
        ),
      );
      setError('No pude actualizar. Probá de nuevo.');
    } finally {
      pendingToggle.current.delete(goal.id);
    }
  }, []);

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {COLUMNS.map((column) => {
          const items = goals.filter((goal) => goal.kind === column.kind);
          const canAdd = drafts[column.kind].trim().length > 0 && !saving;

          return (
            <View key={column.kind} style={styles.card}>
              <Text style={styles.title}>{column.title}</Text>

              <View style={styles.inputRow}>
                <TextInput
                  value={drafts[column.kind]}
                  onChangeText={(value) => {
                    setDrafts((current) => ({ ...current, [column.kind]: value }));
                    if (error) setError(null);
                  }}
                  onSubmitEditing={() => add(column.kind)}
                  placeholder={column.placeholder}
                  placeholderTextColor={glass.faint}
                  style={styles.input}
                  maxLength={120}
                  returnKeyType="done"
                  editable={!saving}
                />

                <Pressable
                  onPress={() => add(column.kind)}
                  disabled={!canAdd}
                  accessibilityRole="button"
                  accessibilityLabel={`Agregar a ${column.title}`}
                  style={({ pressed }) => [
                    styles.addButton,
                    !canAdd && styles.addButtonDisabled,
                    pressed && styles.addButtonPressed,
                  ]}
                >
                  <Text style={styles.addText}>+</Text>
                </Pressable>
              </View>

              <ScrollView
                style={styles.list}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              >
                {items.length === 0 ? (
                  <Text style={styles.empty}>
                    {loading ? 'Cargando…' : 'Nada por acá.'}
                  </Text>
                ) : (
                  items.map((goal) => (
                    <View
                      key={goal.id}
                      style={[styles.item, goal.done && styles.itemDone]}
                    >
                      <Pressable
                        onPress={() => toggle(goal)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: goal.done }}
                        accessibilityLabel={
                          goal.done
                            ? `Desmarcar ${goal.title}`
                            : `Marcar ${goal.title}`
                        }
                        hitSlop={6}
                        style={({ pressed }) => [
                          styles.check,
                          goal.done && styles.checkDone,
                          pressed && styles.checkPressed,
                        ]}
                      >
                        {goal.done ? (
                          <Text style={styles.checkMark}>✓</Text>
                        ) : null}
                      </Pressable>

                      {goal.title.includes('|') ? (
                        <View style={styles.columnsRow}>
                          {goal.title.split('|').map((part, idx) => (
                            <Text
                              key={idx}
                              numberOfLines={1}
                              style={[
                                styles.columnText,
                                goal.done && styles.itemTextDone,
                                idx === 0 && styles.colLeft,
                                idx === 1 && styles.colCenter,
                                idx === 2 && styles.colRight,
                              ]}
                            >
                              {part.trim()}
                            </Text>
                          ))}
                        </View>
                      ) : (
                        <Text
                          style={[
                            styles.itemText,
                            goal.done && styles.itemTextDone,
                          ]}
                          numberOfLines={2}
                        >
                          {goal.title}
                        </Text>
                      )}

                      <Pressable
                        onPress={() => remove(goal)}
                        accessibilityRole="button"
                        accessibilityLabel={`Quitar ${goal.title}`}
                        hitSlop={8}
                        style={({ pressed }) => [
                          styles.removeButton,
                          pressed && styles.removePressed,
                        ]}
                      >
                        <Text style={styles.removeText}>×</Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          );
        })}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: {
    // La altura la define el contenedor de App.tsx; así no se superpone con el timer.
    flex: 1,
    padding: 8,
    gap: 4,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  card: {
    flex: 1,
    minWidth: 0,
    backgroundColor: glass.panel,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 16,
    padding: 7,
    gap: 5,
    overflow: 'hidden',
  },
  title: {
    color: glass.text,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 29,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 0,
    fontSize: 11,
    color: glass.text,
    backgroundColor: glass.field,
  },
  addButton: {
    width: 29,
    height: 29,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.accentStrong,
  },
  addButtonDisabled: {
    opacity: 0.4,
  },
  addButtonPressed: {
    opacity: 0.8,
  },
  addText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 4,
    paddingBottom: 2,
  },
  empty: {
    color: glass.muted,
    fontSize: 10,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: radius.sm,
    paddingLeft: 5,
    paddingRight: 4,
    paddingVertical: 2,
  },
  itemDone: {
    opacity: 0.72,
  },
  check: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.32)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.field,
  },
  checkDone: {
    backgroundColor: glass.mintStrong,
    borderColor: glass.mint,
  },
  checkPressed: {
    opacity: 0.7,
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 12,
  },
  itemText: {
    flex: 1,
    color: glass.text,
    fontSize: 11,
    lineHeight: 14,
  },
  itemTextDone: {
    color: glass.muted,
    textDecorationLine: 'line-through',
  },
  // --- NUEVOS ESTILOS PARA LAS 3 COLUMNAS ---
  columnsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  columnText: {
    flex: 1, // Hace que cada sección ocupe exactamente 1/3 del ancho
    color: glass.text,
    fontSize: 11,
    lineHeight: 14,
  },
  colLeft: {
    textAlign: 'left',
  },
  colCenter: {
    textAlign: 'center',
  },
  colRight: {
    textAlign: 'right',
    paddingRight: 6,
  },
  // ------------------------------------------
  removeButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  removeText: {
    color: glass.danger,
    fontSize: 15,
    lineHeight: 17,
    fontWeight: '600',
  },
  error: {
    color: glass.danger,
    fontSize: 10,
  },
});