import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Platform,
  useWindowDimensions,
  View,
  type ViewProps,
} from 'react-native';
import { countSubjects, statusLabel, type StudySubject } from '../lib/studyPlan';
import { PDF_PICK_ERROR, pickStudyPlanPdf } from '../lib/pickStudyPlanPdf';
import { glass, radius } from '../theme';
import { AuthPanel } from './AuthPanel';
import { useAuth } from './AuthProvider';
import { NAV_GUTTER } from './NavRail';
import { useStudyPlan } from './StudyPlanProvider';

const AMBER = '#F4C95D';
const GREEN = '#5ED7A5';

function PdfGlyph({ size = 22 }: { size?: number }) {
  return (
    <View style={[styles.pdfGlyph, { width: size, height: size * 1.22 }]}>
      <View style={styles.pdfFold} />
      <View style={styles.pdfLine1} />
      <View style={styles.pdfLine2} />
      <View style={styles.pdfLine3} />
    </View>
  );
}

function SubjectRow({
  subject,
  compact,
  onCycle,
  onRemove,
}: {
  subject: StudySubject;
  compact: boolean;
  onCycle: () => void;
  onRemove: () => void;
}) {
  const inProgress = subject.status === 'in_progress';
  const done = subject.status === 'done';

  return (
    <View
      style={[
        styles.subjectRow,
        compact && styles.subjectRowCompact,
        inProgress && styles.subjectRowProgress,
        done && styles.subjectRowDone,
      ]}
    >
      <Pressable
        onPress={onCycle}
        accessibilityRole="button"
        accessibilityLabel={`${subject.name}: ${statusLabel(subject.status)}. Tocar para cambiar`}
        style={({ pressed }) => [styles.subjectMain, pressed && styles.pressed]}
      >
        <View
          style={[
            styles.statusDot,
            inProgress && styles.statusDotProgress,
            done && styles.statusDotDone,
          ]}
        >
          {done ? <Text style={styles.checkText}>✓</Text> : null}
          {inProgress ? <View style={styles.halfDot} /> : null}
        </View>

        <View style={styles.subjectCopy}>
          <Text
            style={[styles.subjectName, done && styles.subjectNameDone]}
            numberOfLines={2}
          >
            {subject.name}
          </Text>
          {subject.code && !compact ? (
            <Text style={styles.subjectCode}>{subject.code}</Text>
          ) : null}
        </View>

        <View
          style={[
            styles.statusPill,
            inProgress && styles.statusPillProgress,
            done && styles.statusPillDone,
          ]}
        >
          <Text
            style={[
              styles.statusPillText,
              inProgress && styles.statusPillTextProgress,
              done && styles.statusPillTextDone,
            ]}
          >
            {compact
              ? done
                ? '✓'
                : inProgress
                  ? '~'
                  : '·'
              : statusLabel(subject.status)}
          </Text>
        </View>
      </Pressable>

      <Pressable
        onPress={onRemove}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Quitar ${subject.name}`}
        style={({ pressed }) => [styles.subjectRemove, pressed && styles.pressed]}
      >
        <Text style={styles.subjectRemoveText}>×</Text>
      </Pressable>
    </View>
  );
}

export function StudyPlanScreen() {
  const auth = useAuth();
  const { width, height } = useWindowDimensions();
  const narrow = width < 760;
  const gutter = narrow ? NAV_GUTTER.narrow : NAV_GUTTER.wide;
  const {
    doc,
    ready,
    error,
    uploadPdf,
    renamePlan,
    cycleSubject,
    addSubject,
    removeSubject,
    clearPlan,
    clearError,
  } = useStudyPlan();

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [hoveredSemester, setHoveredSemester] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  if (auth.status === 'loading' || !ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={glass.accent} />
      </View>
    );
  }

  if (auth.status === 'anonymous') {
    return (
      <View style={[styles.authWrap, { paddingLeft: gutter }]}>
        <AuthPanel />
      </View>
    );
  }

  const counts = countSubjects(doc.years);
  const hasPlan = doc.years.length > 0;
  const total = counts.total || 1;
  // La barra y el porcentaje verde consideran solo finalizadas; el amarillo
  // suma además las cursadas aprobadas.
  const donePct = hasPlan ? (counts.done / total) * 100 : 0;
  const completedPct = Math.round(donePct);
  const withApprovedPct = hasPlan
    ? Math.round(((counts.done + counts.inProgress) / total) * 100)
    : 0;

  const paddingLeft = narrow ? 70 : 24;
  const paddingRight = narrow ? 14 : 24;
  const contentWidth = Math.min(width - paddingLeft - paddingRight, 1560);
  const yearColumns =
    width >= 1000 ? 5 : width >= 760 ? 3 : width >= 520 ? 2 : 1;
  const yearGap = 7;
  const yearWidth = Math.floor(
    (contentWidth - (yearColumns - 1) * yearGap) / yearColumns,
  );
  // Cuatrimestres en paralelo solo si la columna del año es lo bastante ancha.
  const cuatsSideBySide = yearWidth >= 320;
  const compactSubjects = yearWidth < 280;

  // Todas las columnas de año comparten la misma altura, con espacio suficiente
  // para el año que más materias tiene (por ejemplo 4° y 5° año).
  const maxSubjectsInYear = Math.max(
    1,
    ...doc.years.map((year) =>
      year.semesters.reduce((sum, semester) => sum + semester.subjects.length, 0),
    ),
  );
  const gridMinHeight = Math.max(height - 108, maxSubjectsInYear * 38 + 140);

  const handleUpload = async () => {
    if (busy) return;
    setMessage(null);
    clearError();
    setBusy(true);

    try {
      const picked = await pickStudyPlanPdf();
      if (!picked) return;

      const result = await uploadPdf(picked.fileName, picked.base64);
      if (result.notice) {
        setMessage(result.notice);
      } else if (result.subjectsFound > 0) {
        setMessage(
          `Listo: ${result.subjectsFound} ${
            result.subjectsFound === 1 ? 'materia detectada' : 'materias detectadas'
          } y organizadas por año y cuatrimestre.`,
        );
      } else {
        setMessage('No encontré materias en el PDF. Podés agregarlas a mano abajo.');
      }
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      setMessage(
        code === PDF_PICK_ERROR || code === 'invalid_pdf'
          ? 'Ese archivo no es un PDF válido o supera los 8 MB. Probá con otro.'
          : 'No pude analizar el PDF. Probá de nuevo o revisá tu conexión.',
      );
    } finally {
      setBusy(false);
    }
  };

  const submitTitle = () => {
    renamePlan(titleDraft);
    setEditingTitle(false);
  };

  const hoverProps = (semesterId: string): ViewProps =>
    ({
      onMouseEnter: () => setHoveredSemester(semesterId),
      onMouseLeave: () =>
        setHoveredSemester((current) =>
          current === semesterId ? null : current,
        ),
    }) as unknown as ViewProps;

  const submitSubject = (semesterId: string) => {
    const clean = draft.trim();
    if (!clean) return;
    addSubject(semesterId, clean);
    setDraft('');
    setAddingTo(null);
  };

  return (
    <>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        narrow && styles.contentNarrow,
        {
          paddingLeft,
          paddingRight,
          minHeight: height - 12,
          maxWidth: contentWidth + paddingLeft + paddingRight,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerTopLeft}>
            <Text style={styles.eyebrow}>Plan de estudios</Text>
            <View style={styles.experimentalBadge}>
              <View style={styles.experimentalDot} />
              <Text style={styles.experimentalText}>EXPERIMENTAL</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            {hasPlan ? (
              <View style={styles.headerPctGroup}>
                <Text style={styles.headerPct}>{completedPct}% finalizado</Text>
                <Text style={styles.headerPctApproved}>
                  {withApprovedPct}% con cursadas
                </Text>
              </View>
            ) : null}
            {hasPlan ? (
              <Pressable
                onPress={() => setConfirmClearOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Borrar plan de estudios"
                style={({ pressed }) => [
                  styles.headerActionButton,
                  styles.headerActionDanger,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.headerActionText, styles.headerActionTextDanger]}>
                  Borrar
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => void handleUpload()}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={
                hasPlan ? 'Cambiar PDF del plan de estudios' : 'Elegir PDF del plan de estudios'
              }
              style={({ pressed }) => [
                styles.headerActionButton,
                styles.headerActionPrimary,
                (pressed || busy) && styles.pressed,
              ]}
            >
              {busy ? (
                <ActivityIndicator size="small" color={glass.text} />
              ) : (
                <Text style={[styles.headerActionText, styles.headerActionTextPrimary]}>
                  {hasPlan ? 'Cambiar PDF' : 'Elegir PDF'}
                </Text>
              )}
            </Pressable>
          </View>
        </View>

        {hasPlan ? (
          <View style={styles.compactSummary}>
            {editingTitle ? (
              <View style={styles.titleEditRow}>
                <TextInput
                  value={titleDraft}
                  onChangeText={setTitleDraft}
                  placeholder="Nombre de la carrera"
                  placeholderTextColor={glass.faint}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={submitTitle}
                  style={styles.titleInput}
                />
                <Pressable
                  onPress={submitTitle}
                  accessibilityRole="button"
                  accessibilityLabel="Guardar nombre"
                  style={styles.titleSave}
                >
                  <Text style={styles.titleSaveText}>✓</Text>
                </Pressable>
                <Pressable
                  onPress={() => setEditingTitle(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar"
                  style={styles.titleCancel}
                >
                  <Text style={styles.titleCancelText}>×</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => {
                  setTitleDraft(doc.title);
                  setEditingTitle(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Editar nombre del plan"
                style={({ pressed }) => [
                  styles.titleButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.careerTitle} numberOfLines={1}>
                  {doc.title}
                </Text>
                <Text style={styles.editPencil}>✎</Text>
              </Pressable>
            )}

            <View style={styles.progressTrack}>
              <View style={[styles.progressDone, { width: `${donePct}%` }]} />
            </View>

            <View style={styles.legend}>
              <Text style={styles.legendItem}>
                <Text style={styles.legendDotDone}>●</Text> {counts.done} finalizados
              </Text>
              <Text style={styles.legendItem}>
                <Text style={styles.legendDotCurrent}>●</Text>{' '}
                {counts.inProgress} cursadas aprobadas
              </Text>
              <Text style={styles.legendItem}>
                <Text style={styles.legendDotPending}>●</Text>{' '}
                {counts.total - counts.done - counts.inProgress} pendientes
              </Text>
              <Text style={styles.tipText}>
                <Text style={styles.tipYellow}>1 toque</Text> cursada aprobada ·{' '}
                <Text style={styles.tipGreen}>2 toques</Text> finalizado
              </Text>
            </View>
          </View>
        ) : (
          <Text style={styles.subtitle}>
            Subí tu plan en PDF y la IA arma los años, cuatrimestres y materias.
            Vinculado a tu perfil, para retomarlo donde lo dejaste.
          </Text>
        )}
      </View>

      {!hasPlan ? (
        <View style={styles.uploadCard}>
          <View style={styles.uploadIconWrap}>
            <PdfGlyph />
          </View>

          <View style={styles.uploadCopy}>
            <Text style={styles.uploadTitle}>Subí tu plan de estudios</Text>
            <Text style={styles.uploadHint}>
              PDF con el listado de materias, por año y cuatrimestre.
            </Text>
          </View>

          <Pressable
            onPress={() => void handleUpload()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Elegir PDF del plan de estudios"
            style={({ pressed }) => [
              styles.uploadButton,
              (pressed || busy) && styles.pressed,
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.uploadButtonText}>Elegir PDF</Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {busy ? (
        <View style={styles.analyzingRow}>
          <ActivityIndicator size="small" color={AMBER} />
          <Text style={styles.analyzingText}>Leyendo el PDF y armando tu plan…</Text>
        </View>
      ) : null}

      {message ? <Text style={styles.message}>{message}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {hasPlan ? (
        <>
          <View
            style={[
              styles.yearGrid,
              yearColumns > 1 && styles.yearGridFill,
              { minHeight: gridMinHeight },
            ]}
          >
            {doc.years.map((year) => {
              let yearTotal = 0;
              let yearDone = 0;
              for (const semester of year.semesters) {
                for (const subject of semester.subjects) {
                  yearTotal += 1;
                  if (subject.status === 'done') yearDone += 1;
                }
              }

              return (
                <View key={year.id} style={[styles.yearCard, { width: yearWidth }]}>
                  <View style={styles.yearHeader}>
                    <Text style={styles.yearTitle}>{year.name}</Text>
                    <Text style={styles.yearCount}>
                      {yearDone}/{yearTotal} listos
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.semestersRow,
                      cuatsSideBySide && styles.semestersRowSide,
                    ]}
                  >
                    {year.semesters.map((semester, semesterIndex) => {
                      const semTotal = semester.subjects.length;
                      const semDone = semester.subjects.filter(
                        (subject) => subject.status === 'done',
                      ).length;
                      const semPct = semTotal > 0 ? (semDone / semTotal) * 100 : 0;

                      return (
                        <View
                          key={semester.id}
                          style={[
                            styles.semesterSection,
                            cuatsSideBySide &&
                              semesterIndex > 0 &&
                              styles.semesterSectionSide,
                            !cuatsSideBySide &&
                              semesterIndex > 0 &&
                              styles.semesterSectionSpaced,
                          ]}
                        >
                          <View style={styles.semesterHeader}>
                            <Text style={styles.semesterTitle} numberOfLines={1}>
                              {semester.name}
                            </Text>
                            <Text style={styles.semesterDone}>
                              {semDone}/{semTotal} ✓
                            </Text>
                          </View>

                          <View style={styles.semesterTrack}>
                            <View
                              style={[
                                styles.semesterTrackFill,
                                { width: `${semPct}%` },
                              ]}
                            />
                          </View>

                          <View style={styles.subjectList}>
                            {semester.subjects.map((subject) => (
                              <SubjectRow
                                key={subject.id}
                                subject={subject}
                                compact={compactSubjects}
                                onCycle={() => cycleSubject(subject.id)}
                                onRemove={() => removeSubject(subject.id)}
                              />
                            ))}

                            {semester.subjects.length === 0 ? (
                              <Text style={styles.emptySemester}>
                                Sin materias detectadas.
                              </Text>
                            ) : null}
                          </View>

                          <View
                            {...(Platform.OS === 'web' ? hoverProps(semester.id) : {})}
                            style={styles.addZone}
                          >
                            {addingTo === semester.id ? (
                              <View style={styles.addRow}>
                                <TextInput
                                  value={draft}
                                  onChangeText={setDraft}
                                  placeholder="Materia"
                                  placeholderTextColor={glass.faint}
                                  autoCapitalize="words"
                                  returnKeyType="done"
                                  onSubmitEditing={() => submitSubject(semester.id)}
                                  style={styles.addInput}
                                />
                                <Pressable
                                  onPress={() => submitSubject(semester.id)}
                                  style={styles.addConfirm}
                                >
                                  <Text style={styles.addConfirmText}>+</Text>
                                </Pressable>
                                <Pressable
                                  onPress={() => {
                                    setAddingTo(null);
                                    setDraft('');
                                  }}
                                  style={styles.addCancel}
                                >
                                  <Text style={styles.addCancelText}>×</Text>
                                </Pressable>
                              </View>
                            ) : Platform.OS === 'web' &&
                              hoveredSemester !== semester.id ? null : (
                              <Pressable
                                onPress={() => {
                                  setAddingTo(semester.id);
                                  setDraft('');
                                }}
                                style={({ pressed }) => [
                                  styles.addButton,
                                  pressed && styles.pressed,
                                ]}
                              >
                                <Text style={styles.addButtonText}>
                                  + Agregar materia
                                </Text>
                              </Pressable>
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>

        </>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Todavía no hay un plan cargado</Text>
          <Text style={styles.emptyText}>
            Elegí el PDF de tu carrera y el plan se arma automáticamente acá,
            separado por años y cuatrimestres.
          </Text>
        </View>
      )}
    </ScrollView>

      <Modal
        visible={confirmClearOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmClearOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setConfirmClearOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Cerrar confirmación"
          />
          <View
            style={styles.modalDialog}
            accessibilityViewIsModal
          >
            <Text style={styles.modalTitle}>¿Borrar plan de estudios?</Text>
            <Text style={styles.modalBody}>
              Se van a borrar todas las materias y tu progreso. Esta acción no se
              puede deshacer.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setConfirmClearOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="No borrar"
                style={({ pressed }) => [
                  styles.modalButton,
                  styles.modalButtonNo,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.modalButtonNoText}>No</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setConfirmClearOpen(false);
                  void clearPlan();
                }}
                accessibilityRole="button"
                accessibilityLabel="Sí, borrar plan"
                style={({ pressed }) => [
                  styles.modalButton,
                  styles.modalButtonYes,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.modalButtonYesText}>Sí, borrar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  authWrap: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    paddingTop: 14,
    paddingBottom: 20,
    gap: 9,
    width: '100%',
    alignSelf: 'center',
  },
  contentNarrow: {
    paddingTop: 10,
    paddingBottom: 18,
    gap: 8,
  },
  header: {
    gap: 5,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
  },
  headerPctGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerPct: {
    color: GREEN,
    fontSize: 13,
    fontWeight: '700',
  },
  headerPctApproved: {
    color: AMBER,
    fontSize: 12.5,
    fontWeight: '700',
  },
  headerActionButton: {
    minHeight: 28,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    backgroundColor: 'rgba(156, 203, 255, 0.12)',
  },
  headerActionDanger: {
    borderColor: 'rgba(255, 156, 156, 0.42)',
    backgroundColor: 'rgba(255, 156, 156, 0.1)',
  },
  headerActionPrimary: {
    borderColor: 'rgba(156, 203, 255, 0.42)',
  },
  headerActionText: {
    fontSize: 11,
    fontWeight: '600',
  },
  headerActionTextDanger: {
    color: glass.danger,
  },
  headerActionTextPrimary: {
    color: glass.accent,
  },
  eyebrow: {
    color: glass.accent,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  experimentalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(244, 201, 93, 0.55)',
    backgroundColor: 'rgba(244, 201, 93, 0.13)',
  },
  experimentalDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: AMBER,
  },
  experimentalText: {
    color: AMBER,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1,
  },
  subtitle: {
    color: glass.muted,
    fontSize: 12.5,
    lineHeight: 18,
    maxWidth: 620,
  },
  compactSummary: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: glass.border,
    backgroundColor: glass.panel,
    gap: 6,
  },
  titleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  careerTitle: {
    flexShrink: 1,
    color: glass.text,
    fontSize: 15,
    fontWeight: '600',
  },
  editPencil: {
    color: glass.faint,
    fontSize: 11,
  },
  titleEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  titleInput: {
    flex: 1,
    minWidth: 0,
    height: 30,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: glass.accent,
    backgroundColor: glass.field,
    color: glass.text,
    fontSize: 13,
    fontWeight: '600',
  },
  titleSave: {
    width: 26,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.accentStrong,
  },
  titleSaveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  titleCancel: {
    width: 22,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCancelText: {
    color: glass.muted,
    fontSize: 16,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  progressDone: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: GREEN,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  legendItem: {
    color: glass.textSoft,
    fontSize: 10.5,
  },
  legendDotDone: { color: GREEN },
  legendDotCurrent: { color: AMBER },
  legendDotPending: { color: 'rgba(255,255,255,0.35)' },
  tipText: {
    marginLeft: 'auto',
    color: glass.muted,
    fontSize: 10,
  },
  tipYellow: {
    color: AMBER,
    fontWeight: '600',
  },
  tipGreen: {
    color: GREEN,
    fontWeight: '600',
  },
  uploadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(156, 203, 255, 0.45)',
    backgroundColor: 'rgba(10, 24, 40, 0.62)',
  },
  uploadIconWrap: {
    width: 44,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(156, 203, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(156, 203, 255, 0.3)',
  },
  pdfGlyph: {
    borderWidth: 1.5,
    borderColor: glass.accent,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: 'rgba(156, 203, 255, 0.1)',
  },
  pdfFold: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 7,
    height: 7,
    borderLeftWidth: 1.2,
    borderBottomWidth: 1.2,
    borderBottomLeftRadius: 2,
    borderColor: glass.accent,
    backgroundColor: 'rgba(10, 24, 40, 0.9)',
  },
  pdfLine1: {
    position: 'absolute',
    left: 3.5,
    top: 10,
    width: 12,
    height: 1.4,
    borderRadius: 1,
    backgroundColor: 'rgba(156, 203, 255, 0.8)',
  },
  pdfLine2: {
    position: 'absolute',
    left: 3.5,
    top: 14,
    width: 14,
    height: 1.4,
    borderRadius: 1,
    backgroundColor: 'rgba(156, 203, 255, 0.55)',
  },
  pdfLine3: {
    position: 'absolute',
    left: 3.5,
    top: 18,
    width: 9,
    height: 1.4,
    borderRadius: 1,
    backgroundColor: 'rgba(156, 203, 255, 0.4)',
  },
  uploadCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  uploadTitle: {
    color: glass.text,
    fontSize: 14,
    fontWeight: '600',
  },
  uploadHint: {
    color: glass.muted,
    fontSize: 11.5,
    lineHeight: 16,
  },
  uploadButton: {
    minHeight: 36,
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.accentStrong,
  },
  uploadButtonText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  analyzingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  analyzingText: {
    color: AMBER,
    fontSize: 11.5,
  },
  message: {
    color: glass.accent,
    fontSize: 11,
    lineHeight: 15,
    paddingHorizontal: 4,
  },
  error: {
    color: glass.danger,
    fontSize: 11,
    lineHeight: 15,
    paddingHorizontal: 4,
  },
  emptyCard: {
    padding: 18,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: glass.border,
    backgroundColor: glass.panel,
    gap: 6,
  },
  emptyTitle: {
    color: glass.text,
    fontSize: 15,
    fontWeight: '600',
  },
  emptyText: {
    color: glass.muted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    gap: 7,
  },
  yearGridFill: {
    flexGrow: 1,
  },
  yearCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: glass.border,
    backgroundColor: glass.panel,
    overflow: 'hidden',
  },
  yearHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(156, 203, 255, 0.25)',
    backgroundColor: 'rgba(156, 203, 255, 0.11)',
  },
  yearTitle: {
    color: glass.text,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  yearCount: {
    marginLeft: 'auto',
    color: glass.muted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  semestersRow: {
    flexDirection: 'column',
    flex: 1,
  },
  semestersRowSide: {
    flexDirection: 'row',
  },
  semesterSection: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 6,
  },
  semesterSectionSide: {
    borderLeftWidth: 1,
    borderLeftColor: glass.borderSoft,
  },
  semesterSectionSpaced: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(156, 203, 255, 0.26)',
  },
  semesterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  semesterTitle: {
    flexShrink: 1,
    color: glass.accentSoft,
    fontSize: 12.5,
    fontWeight: '700',
  },
  semesterDone: {
    color: GREEN,
    fontSize: 10,
    fontWeight: '600',
  },
  semesterTrack: {
    height: 2,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  semesterTrackFill: {
    height: '100%',
    backgroundColor: GREEN,
  },
  subjectList: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 4,
  },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 30,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: glass.borderSoft,
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
    overflow: 'hidden',
  },
  subjectRowCompact: {
    borderRadius: 8,
    minHeight: 28,
  },
  subjectRowProgress: {
    borderColor: 'rgba(244, 201, 93, 0.48)',
    backgroundColor: 'rgba(244, 201, 93, 0.11)',
  },
  subjectRowDone: {
    borderColor: 'rgba(94, 215, 165, 0.45)',
    backgroundColor: 'rgba(94, 215, 165, 0.1)',
  },
  subjectMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingLeft: 7,
  },
  statusDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.4,
    borderColor: 'rgba(255,255,255,0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDotProgress: {
    borderColor: AMBER,
    backgroundColor: 'rgba(244, 201, 93, 0.16)',
  },
  statusDotDone: {
    borderColor: GREEN,
    backgroundColor: GREEN,
  },
  halfDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: AMBER,
  },
  checkText: {
    color: '#082419',
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 13,
  },
  subjectCopy: {
    flex: 1,
    minWidth: 0,
  },
  subjectName: {
    color: 'rgba(244, 249, 255, 0.88)',
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 15,
  },
  subjectNameDone: {
    color: 'rgba(244, 249, 255, 0.72)',
  },
  subjectCode: {
    color: glass.faint,
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  statusPill: {
    minWidth: 18,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  statusPillProgress: {
    backgroundColor: 'rgba(244, 201, 93, 0.22)',
  },
  statusPillDone: {
    backgroundColor: 'rgba(94, 215, 165, 0.2)',
  },
  statusPillText: {
    color: glass.muted,
    fontSize: 9,
    fontWeight: '600',
  },
  statusPillTextProgress: {
    color: AMBER,
  },
  statusPillTextDone: {
    color: GREEN,
  },
  subjectRemove: {
    width: 17,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  subjectRemoveText: {
    color: glass.faint,
    fontSize: 14,
    lineHeight: 16,
  },
  emptySemester: {
    color: glass.faint,
    fontSize: 10.5,
    paddingVertical: 2,
  },
  addZone: {
    height: 28,
    justifyContent: 'flex-end',
  },
  addButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  addButtonText: {
    color: glass.accent,
    fontSize: 10.5,
    fontWeight: '600',
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addInput: {
    flex: 1,
    minWidth: 0,
    height: 28,
    paddingHorizontal: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: glass.borderStrong,
    backgroundColor: glass.field,
    color: glass.text,
    fontSize: 11.5,
  },
  addConfirm: {
    width: 26,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.accentStrong,
  },
  addConfirmText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  addCancel: {
    width: 20,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCancelText: {
    color: glass.muted,
    fontSize: 16,
  },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(3, 8, 14, 0.72)',
  },
  modalDialog: {
    width: '100%',
    maxWidth: 380,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: glass.borderStrong,
    backgroundColor: 'rgba(7, 16, 28, 0.96)',
    gap: 10,
  },
  modalTitle: {
    color: glass.text,
    fontSize: 17,
    fontWeight: '600',
  },
  modalBody: {
    color: glass.textSoft,
    fontSize: 13,
    lineHeight: 19,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  modalButton: {
    minHeight: 38,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  modalButtonNo: {
    borderColor: glass.borderStrong,
    backgroundColor: glass.field,
  },
  modalButtonNoText: {
    color: glass.text,
    fontSize: 13,
    fontWeight: '600',
  },
  modalButtonYes: {
    borderColor: 'rgba(255, 156, 156, 0.55)',
    backgroundColor: 'rgba(212, 107, 107, 0.28)',
  },
  modalButtonYesText: {
    color: glass.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
  },
});
