import React, { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Button, Chip, Field, Row, Sheet, Txt } from '../ui';
import { Icon } from '../Icon';
import { useData } from '../../state/DataProvider';
import { newId } from '../../state/storage';
import type { Course, StudyItem, StudyKind } from '../../state/types';
import { DEFAULT_MINUTES, KIND_LABELS, seriesTitles } from '../../lib/planner';
import { parseIcs, previewImport, ImportPreview } from '../../lib/ics';
import { parseUserDate, shortDate, today } from '../../lib/dates';
import { academicYear, hebrewYear, partLabel, Term, TERM_PARTS, termOf } from '../../lib/semester';
import { COURSE_COLORS, courseColor } from './common';

const KINDS: StudyKind[] = ['lecture', 'practice', 'reading', 'assignment', 'review'];

/* ---------- Course ---------- */

export function CourseSheet({ visible, onClose, course }: { visible: boolean; onClose: () => void; course?: Course | null }) {
  const { data, theme: t, upsert, replaceAll } = useData();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>('study');
  const [term, setTerm] = useState<Term | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const thisYear = academicYear(new Date());
  const years = [thisYear + 1, thisYear, thisYear - 1, thisYear - 2, thisYear - 3];

  useEffect(() => {
    if (!visible) return;
    setName(course?.name ?? '');
    setTerm(course ? course.term : termOf(new Date()));
    setColor(course?.color ?? COURSE_COLORS[data.courses.length % COURSE_COLORS.length]);
    setError(null);
    setConfirm(false);
  }, [visible, course]);

  const save = () => {
    const n = name.trim();
    if (!n) return setError('איך קוראים לקורס?');
    if (data.courses.some((c) => c.id !== course?.id && c.name.trim() === n)) return setError('כבר יש קורס בשם הזה');
    const changed = JSON.stringify(term ?? null) !== JSON.stringify(course?.term ?? null);
    upsert('courses', { ...(course ?? {}), id: course?.id ?? newId(), name: n, color, term, termManual: course?.termManual || changed || !course });
    // Keep linked exams showing the new name.
    onClose();
  };

  const del = () => {
    if (!course) return;
    if (!confirm) return setConfirm(true);
    replaceAll({
      ...data,
      courses: data.courses.filter((c) => c.id !== course.id),
      studyItems: data.studyItems.filter((i) => i.courseId !== course.id),
      exams: data.exams.map((e) => (e.courseId === course.id ? { ...e, courseId: undefined } : e)),
    });
    onClose();
  };

  const count = course ? data.studyItems.filter((i) => i.courseId === course.id).length : 0;

  return (
    <Sheet visible={visible} onClose={onClose} title={course ? 'עריכת קורס' : 'קורס חדש'}>
      <Field label="שם הקורס" value={name} onChangeText={(v) => { setName(v); setError(null); }} placeholder="מבוא לכלכלה" autoFocus={!course} error={error} />
      <Txt weight="medium" size={14}>צבע</Txt>
      <Row gap={10} style={{ flexWrap: 'wrap' }}>
        {COURSE_COLORS.map((c) => {
          const hex = courseColor(t, { id: '', name: '', color: c });
          return (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityState={{ selected: color === c }}
              accessibilityLabel={`צבע ${COURSE_COLORS.indexOf(c) + 1}`}
              onPress={() => setColor(c)}
              style={{
                width: 40, height: 40, borderRadius: 20, backgroundColor: hex, alignItems: 'center', justifyContent: 'center',
                borderWidth: color === c ? 3 : 0, borderColor: t.text,
              }}
            >
              {color === c ? <Icon name="check" size={18} color="#FFFFFF" strokeWidth={3} /> : null}
            </Pressable>
          );
        })}
      </Row>
      <Txt weight="medium" size={14}>שנה</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {years.map((y) => (
          <Chip key={y} label={hebrewYear(y)} selected={term?.year === y} onPress={() => setTerm({ year: y, part: term?.part ?? 'a' })} />
        ))}
      </Row>
      <Txt weight="medium" size={14}>סמסטר</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {TERM_PARTS.map((p) => (
          <Chip key={p} label={partLabel(p)} selected={term?.part === p} onPress={() => setTerm({ year: term?.year ?? thisYear, part: p })} />
        ))}
        <Chip label="בלי" selected={!term} onPress={() => setTerm(undefined)} />
      </Row>
      <Button label="שמירה" onPress={save} />
      {course ? (
        <Button
          label={course.archived ? 'החזרה לרשימה' : 'הסתרת הקורס'}
          variant="soft"
          onPress={() => { upsert('courses', { ...course, archived: !course.archived }); onClose(); }}
        />
      ) : null}
      {course && !course.externalId ? (
        <Button
          label={confirm ? `בטוח? יימחקו גם ${count} פריטים` : 'מחיקת הקורס'}
          variant="danger"
          icon="trash"
          onPress={del}
        />
      ) : null}
    </Sheet>
  );
}

/* ---------- Study item (one, or a numbered series) ---------- */

export function StudyItemSheet({
  visible, onClose, item, courseId,
}: { visible: boolean; onClose: () => void; item?: StudyItem | null; courseId?: string }) {
  const { data, theme: t, upsert, remove, replaceAll } = useData();
  const [course, setCourse] = useState<string | undefined>();
  const [kind, setKind] = useState<StudyKind>('lecture');
  const [series, setSeries] = useState(false);
  const [title, setTitle] = useState('');
  const [from, setFrom] = useState('1');
  const [to, setTo] = useState('13');
  const [minutes, setMinutes] = useState(String(DEFAULT_MINUTES.lecture));
  const [due, setDue] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setCourse(item?.courseId ?? courseId ?? data.courses[0]?.id);
    setKind(item?.kind ?? 'lecture');
    setSeries(false);
    setTitle(item?.title ?? '');
    setFrom('1');
    setTo('13');
    setMinutes(String(item?.minutes ?? DEFAULT_MINUTES.lecture));
    setDue(item?.dueDate ? shortDate(item.dueDate) : '');
    setError(null);
  }, [visible, item, courseId]);

  const pickKind = (k: StudyKind) => {
    setKind(k);
    if (!item) setMinutes(String(DEFAULT_MINUTES[k]));
  };

  const save = () => {
    if (!course) return setError('צריך לבחור קורס');
    const mins = Number(minutes);
    if (!Number.isFinite(mins) || mins < 5 || mins > 600) return setError('זמן בין 5 ל־600 דקות');
    let dueDate: string | undefined;
    if (due.trim()) {
      dueDate = item?.dueDate && due === shortDate(item.dueDate) ? item.dueDate : parseUserDate(due) ?? undefined;
      if (!dueDate) return setError('תאריך לא תקין – למשל 20.1');
    }
    if (series && !item) {
      const a = Number(from);
      const b = Number(to);
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < a || b - a > 60) return setError('טווח לא תקין – למשל 1 עד 13');
      const base = title.trim() || KIND_LABELS[kind];
      const items: StudyItem[] = seriesTitles(base, a, b).map((tt) => ({
        id: newId(), courseId: course, title: tt, kind, minutes: Math.round(mins), dueDate, done: false,
      }));
      replaceAll({ ...data, studyItems: [...data.studyItems, ...items] });
      return onClose();
    }
    const tt = title.trim() || KIND_LABELS[kind];
    upsert('studyItems', {
      ...(item ?? { done: false }),
      id: item?.id ?? newId(),
      courseId: course,
      title: tt,
      kind,
      minutes: Math.round(mins),
      dueDate,
    } as StudyItem);
    onClose();
  };

  if (visible && data.courses.length === 0) {
    return (
      <Sheet visible={visible} onClose={onClose} title="קודם קורס">
        <Txt>כדי להוסיף חומר צריך קורס אחד לפחות. אפשר להוסיף קורס בלשונית "קורסים".</Txt>
        <Button label="הבנתי" onPress={onClose} />
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={item ? 'עריכה' : 'הוספת חומר'}>
      <Txt weight="medium" size={14}>קורס</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {data.courses.filter((c) => !c.archived || c.id === course).map((c) => (
          <Chip key={c.id} label={c.name} selected={course === c.id} color={courseColor(t, c)} onPress={() => setCourse(c.id)} />
        ))}
      </Row>
      <Txt weight="medium" size={14}>סוג</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {KINDS.map((k) => <Chip key={k} label={KIND_LABELS[k]} selected={kind === k} onPress={() => pickKind(k)} />)}
      </Row>
      {!item ? (
        <Row gap={8}>
          <Chip label="פריט אחד" selected={!series} onPress={() => setSeries(false)} />
          <Chip label="סדרה ממוספרת" selected={series} onPress={() => setSeries(true)} />
        </Row>
      ) : null}
      {series ? (
        <>
          <Field label="שם הסדרה" value={title} onChangeText={setTitle} placeholder={KIND_LABELS[kind]} />
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <Field flex label="מ־" value={from} onChangeText={setFrom} keyboardType="numeric" />
            <Field flex label="עד" value={to} onChangeText={setTo} keyboardType="numeric" />
          </Row>
          <Txt size={13} muted>
            ייווצרו {Math.max(0, Number(to) - Number(from) + 1) || 0} פריטים: {(title.trim() || KIND_LABELS[kind])} {from}, {(title.trim() || KIND_LABELS[kind])} {Number(from) + 1}…
          </Txt>
        </>
      ) : (
        <Field label="כותרת" value={title} onChangeText={setTitle} placeholder={`${KIND_LABELS[kind]} 1`} autoFocus={!item} />
      )}
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Field flex label={series ? 'דקות לכל אחד' : 'כמה זמן (דקות)'} value={minutes} onChangeText={setMinutes} keyboardType="numeric" />
        <Field flex label="תאריך הגשה" value={due} onChangeText={setDue} placeholder="לא חובה" />
      </Row>
      {error ? <Txt size={14} color={t.danger}>{error}</Txt> : null}
      <Button label="שמירה" onPress={save} />
      {item ? <Button label="מחיקה" variant="danger" icon="trash" onPress={() => { remove('studyItems', item.id); onClose(); }} /> : null}
    </Sheet>
  );
}

/* ---------- Study settings ---------- */

const DAY_LETTERS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const MINUTE_OPTIONS = [30, 60, 90, 120, 180, 240, 300];

export function StudySettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { data, updateSettings } = useData();
  const s = data.settings;
  const toggleDay = (d: number) =>
    updateSettings({ studyDaysOff: s.studyDaysOff.includes(d) ? s.studyDaysOff.filter((x) => x !== d) : [...s.studyDaysOff, d].sort() });
  return (
    <Sheet visible={visible} onClose={onClose} title="הגדרות תוכנית">
      <Txt weight="medium" size={14}>כמה זמן ללמוד ביום?</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {MINUTE_OPTIONS.map((m) => (
          <Chip key={m} label={m < 60 ? `${m} דק׳` : `${m / 60} ש׳`} selected={s.studyMinutesPerDay === m} onPress={() => updateSettings({ studyMinutesPerDay: m })} />
        ))}
      </Row>
      <Txt weight="medium" size={14}>ימים בלי לימודים</Txt>
      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        {DAY_LETTERS.map((l, d) => (
          <Chip key={d} label={l} selected={s.studyDaysOff.includes(d)} onPress={() => toggleDay(d)} />
        ))}
      </Row>
      <Txt size={13} muted>התוכנית מתעדכנת לבד: מה שלא מספיקים עובר ליום הבא, ומטלות עם הגשה קרובה עולות קודם.</Txt>
      <Button label="סיום" onPress={onClose} />
    </Sheet>
  );
}

/* ---------- Import a calendar file from Moodle (or any LMS) ---------- */

async function readPicked(asset: DocumentPicker.DocumentPickerAsset): Promise<string> {
  if (Platform.OS === 'web' && asset.file) return asset.file.text();
  const res = await fetch(asset.uri);
  return res.text();
}

export function ImportSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { data, theme: t, replaceAll } = useData();
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setPreview(null);
      setError(null);
    }
  }, [visible]);

  const pick = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['text/calendar', 'text/plain', '*/*'], copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const text = await readPicked(res.assets[0]);
      const events = parseIcs(text);
      if (events.length === 0) return setError('לא מצאתי אירועים בקובץ. צריך קובץ ‎.ics‎ של לוח שנה.');
      setPreview(
        previewImport(events, data.courses, data.studyItems, today(), newId, (i) => COURSE_COLORS[i % COURSE_COLORS.length]),
      );
    } catch {
      setError('לא הצלחתי לקרוא את הקובץ. כדאי לנסות שוב.');
    } finally {
      setBusy(false);
    }
  };

  const apply = () => {
    if (!preview) return;
    const updated = new Map(preview.updated.map((i) => [i.id, i]));
    replaceAll({
      ...data,
      courses: [...data.courses, ...preview.newCourses],
      studyItems: [...data.studyItems.map((i) => updated.get(i.id) ?? i), ...preview.added],
    });
    onClose();
  };

  const nothing = preview && preview.added.length === 0 && preview.updated.length === 0;

  return (
    <Sheet visible={visible} onClose={onClose} title="ייבוא מטלות ממודל">
      {!preview ? (
        <>
          <View style={{ gap: 6 }}>
            <Txt weight="bold">איך מוציאים את הקובץ מהמודל?</Txt>
            <Txt size={14}>1. במודל: לוח שנה (Calendar).</Txt>
            <Txt size={14}>2. למטה: "ייצוא לוח שנה" (Export calendar).</Txt>
            <Txt size={14}>3. אירועים: "כל הקורסים". טווח: "האחרונים ו־60 הימים הבאים".</Txt>
            <Txt size={14}>4. "ייצוא" – יורד קובץ ‎icalexport.ics‎.</Txt>
            <Txt size={13} muted>עובד עם כל מודל בכל מוסד, וגם עם קבצי ‎.ics‎ ממערכות אחרות. אפשר לייבא שוב מתי שרוצים – מה שכבר קיים לא יוכפל.</Txt>
          </View>
          {error ? <Txt size={14} color={t.danger}>{error}</Txt> : null}
          <Button label={busy ? 'רגע…' : 'בחירת קובץ'} icon="calendar" disabled={busy} onPress={pick} />
        </>
      ) : (
        <>
          {nothing ? (
            <Txt>הכול כבר מעודכן – אין מטלות חדשות ✦</Txt>
          ) : (
            <View style={{ gap: 6 }}>
              {preview.added.length ? <Txt weight="bold">{preview.added.length} מטלות חדשות</Txt> : null}
              {preview.updated.length ? <Txt>{preview.updated.length} מטלות עם תאריך שהשתנה</Txt> : null}
              {preview.newCourses.length ? <Txt>קורסים חדשים: {preview.newCourses.map((c) => c.name).join(', ')}</Txt> : null}
              {preview.added.slice(0, 6).map((i) => (
                <Txt key={i.id} size={13} muted>• {i.title} – {shortDate(i.dueDate!)}</Txt>
              ))}
              {preview.added.length > 6 ? <Txt size={13} muted>ועוד {preview.added.length - 6}…</Txt> : null}
            </View>
          )}
          {preview.skippedPast ? <Txt size={13} muted>דילגתי על {preview.skippedPast} אירועים שכבר עברו.</Txt> : null}
          {nothing ? <Button label="סגירה" onPress={onClose} /> : <Button label="הוספה לתוכנית" onPress={apply} />}
          <Button label="קובץ אחר" variant="ghost" onPress={() => setPreview(null)} />
        </>
      )}
    </Sheet>
  );
}

/* ---------- Assign many courses to one semester ---------- */

export function AssignTermSheet({ visible, onClose, courses }: { visible: boolean; onClose: () => void; courses: Course[] }) {
  const { data, theme: t, replaceAll } = useData();
  const thisYear = academicYear(new Date());
  const years = [thisYear, thisYear - 1, thisYear - 2, thisYear - 3, thisYear - 4];
  const [term, setTerm] = useState<Term>(termOf(new Date()));
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!visible) return;
    setTerm(termOf(new Date()));
    setPicked(new Set());
  }, [visible]);

  const toggle = (id: string) => {
    const next = new Set(picked);
    next.has(id) ? next.delete(id) : next.add(id);
    setPicked(next);
  };

  const save = () => {
    replaceAll({ ...data, courses: data.courses.map((c) => (picked.has(c.id) ? { ...c, term, termManual: true } : c)) });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="שיוך לסמסטר">
      <Txt muted size={14}>בוחרים שנה וסמסטר, מסמנים את הקורסים ששייכים אליו, ושומרים.</Txt>
      <Txt weight="medium" size={14}>שנה</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {years.map((y) => (
          <Chip key={y} label={hebrewYear(y)} selected={term.year === y} onPress={() => setTerm({ ...term, year: y })} />
        ))}
      </Row>
      <Txt weight="medium" size={14}>סמסטר</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {TERM_PARTS.map((p) => (
          <Chip key={p} label={partLabel(p)} selected={term.part === p} onPress={() => setTerm({ ...term, part: p })} />
        ))}
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt weight="medium" size={14}>קורסים ({picked.size} נבחרו)</Txt>
        <Button small variant="ghost" label={picked.size === courses.length ? 'ניקוי' : 'בחירת כולם'}
          onPress={() => setPicked(picked.size === courses.length ? new Set() : new Set(courses.map((c) => c.id)))} />
      </Row>
      {courses.map((c) => {
        const on = picked.has(c.id);
        return (
          <Pressable
            key={c.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => toggle(c.id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}
          >
            <View style={{
              width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: on ? t.accent : t.muted,
              backgroundColor: on ? t.accent : 'transparent', alignItems: 'center', justifyContent: 'center',
            }}>
              {on ? <Icon name="check" size={14} color="#FFFFFF" strokeWidth={3} /> : null}
            </View>
            <Txt style={{ flex: 1 }}>{c.name}</Txt>
          </Pressable>
        );
      })}
      <Button label={picked.size ? `שיוך ${picked.size} קורסים` : 'שיוך'} disabled={!picked.size} onPress={save} />
    </Sheet>
  );
}
