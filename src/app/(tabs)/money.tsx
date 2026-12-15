import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Chip, Empty, Field, IconButton, money, Row, Screen, SectionTitle, Sheet, Toggle, Txt } from '../../components/ui';
import { useData, useWords } from '../../state/DataProvider';
import { newId } from '../../state/storage';
import type { Job, Shift } from '../../state/types';
import { computeMonth, TAX_CONFIG } from '../../lib/salary';
import { currentMonth, monthName, parseUserDate, shiftMonth, shortDate, today } from '../../lib/dates';
import { XP, xpLabel } from '../../lib/gamification';

const JOB_COLORS = ['work', 'projects', 'money', 'sport', 'calendar', 'exams'] as const;

export default function MoneyScreen() {
  const { data, theme: t, upsert, updateSettings } = useData();
  const w = useWords();
  const s = data.settings;
  const [month, setMonth] = useState(currentMonth());
  const [jobSheet, setJobSheet] = useState<{ open: boolean; job: Job | null }>({ open: false, job: null });
  const [shiftSheet, setShiftSheet] = useState<{ open: boolean; shift: Shift | null }>({ open: false, shift: null });
  const [, tick] = useState(0);

  // Refresh the running clock once a minute.
  useEffect(() => {
    if (!s.clockIn) return;
    const id = setInterval(() => tick((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, [s.clockIn]);

  const r = useMemo(
    () => computeMonth(data.jobs, data.shifts, month, { creditPoints: s.creditPoints }),
    [data.jobs, data.shifts, month, s.creditPoints],
  );
  const shifts = data.shifts.filter((x) => x.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
  const jobColor = (job?: Job) => (job?.color && job.color in t.colors ? t.colors[job.color as keyof typeof t.colors] : t.colors.work);

  const clockJob = s.clockIn ? data.jobs.find((j) => j.id === s.clockIn!.jobId) : undefined;
  const runningMinutes = s.clockIn ? Math.max(0, Math.round((Date.now() - new Date(s.clockIn.start).getTime()) / 60000)) : 0;

  const clockOut = () => {
    if (!s.clockIn) return;
    const hours = Math.round((runningMinutes / 60) * 4) / 4; // quarter hours
    if (hours > 0) upsert('shifts', { id: newId(), jobId: s.clockIn.jobId, date: s.clockIn.start.slice(0, 10), hours });
    updateSettings({ clockIn: null });
  };

  const parts = [
    { label: `פנסיה`, value: r.pension, color: t.colors.calendar },
    { label: 'ביטוח לאומי + בריאות', value: r.nationalInsurance + r.health, color: t.colors.exams },
    { label: 'מס הכנסה', value: r.incomeTax, color: t.colors.sport },
    ...(r.studyFund > 0 ? [{ label: 'קרן השתלמות', value: r.studyFund, color: t.colors.projects }] : []),
  ];

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt weight="bold" size={26}>כסף</Txt>
        <Row gap={4}>
          <IconButton icon="chevronRight" label="חודש קודם" onPress={() => setMonth(shiftMonth(month, -1))} />
          <Txt weight="medium" size={14} style={{ minWidth: 92, textAlign: 'center' }}>{monthName(month)}</Txt>
          <IconButton icon="chevronLeft" label="חודש הבא" onPress={() => setMonth(shiftMonth(month, 1))} />
        </Row>
      </Row>

      {data.jobs.length === 0 ? (
        <Card>
          <Txt weight="bold" size={18}>{w('בואי', 'בוא', 'בואו')} נוסיף את העבודות שלך</Txt>
          <Txt muted size={14} style={{ lineHeight: 21 }}>
            לכל עבודה: שכר לשעה או משכורת חודשית, ואחוז הפנסיה. אחר כך מדווחים משמרות (או לוחצים על שעון הנוכחות) והנטו מתעדכן לבד.
          </Txt>
          <Button label="עבודה ראשונה" icon="plus" onPress={() => setJobSheet({ open: true, job: null })} />
        </Card>
      ) : (
        <>
          <Card>
            <Txt size={13} muted>נטו משוער ל{monthName(month)}</Txt>
            <Txt weight="black" size={40} color={t.colors.money}>{money(r.net)}</Txt>
            <Txt size={13} muted>
              מתוך {money(r.gross)} ברוטו · {r.perJob.reduce((a, j) => a + j.hours, 0)} שעות
            </Txt>
          </Card>

          {s.clockIn ? (
            <Card tint={t.surfaceAlt}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ gap: 2 }}>
                  <Txt weight="bold" size={16}>במשמרת ב{clockJob?.name ?? 'עבודה'}</Txt>
                  <Txt size={13} muted>{Math.floor(runningMinutes / 60)} שע׳ {runningMinutes % 60} דק׳ · מאז {s.clockIn.start.slice(11, 16)}</Txt>
                </View>
                <Button small label="סיום משמרת" onPress={clockOut} />
              </Row>
            </Card>
          ) : (
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {data.jobs.filter((j) => j.payType === 'hourly').map((j) => (
                <Button key={j.id} small variant="soft" icon="clock" label={`נכנסתי ל${j.name}`}
                  onPress={() => updateSettings({ clockIn: { jobId: j.id, start: localIso() } })} />
              ))}
            </Row>
          )}

          <Card>
            <Txt weight="bold" size={16}>מה יורד לך מהשכר</Txt>
            {r.gross > 0 ? (
              <View style={{ flexDirection: 'row', height: 12, borderRadius: 999, overflow: 'hidden', gap: 2 }}>
                <View style={{ flex: Math.max(r.net, 0), backgroundColor: t.colors.money }} />
                {parts.filter((p) => p.value > 0).map((p) => <View key={p.label} style={{ flex: p.value, backgroundColor: p.color }} />)}
              </View>
            ) : null}
            {parts.map((p) => (
              <Row key={p.label} style={{ justifyContent: 'space-between' }}>
                <Row gap={8}>
                  <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: p.color }} />
                  <Txt size={14}>{p.label}</Txt>
                </Row>
                <Txt size={14}>{p.value > 0 ? `${money(p.value)}−` : '₪0'}</Txt>
              </Row>
            ))}
            {r.gross > 0 && r.incomeTax === 0 ? (
              <Txt size={12} muted style={{ lineHeight: 18 }}>{s.creditPoints} נקודות זיכוי מכסות את כל המס בהכנסה הזאת.</Txt>
            ) : null}
          </Card>

          {r.hasSecondaryIncome ? (
            <Card tint={t.dark ? '#2A2416' : '#FFF6DC'} style={{ borderWidth: 1.5, borderColor: t.colors.money }}>
              <Txt size={14} style={{ lineHeight: 21 }}>
                <Txt weight="bold" size={14}>{w('שימי לב', 'שים לב', 'חשוב לדעת')}: </Txt>
                יש לך יותר ממעסיק אחד החודש. בלי תיאום מס, המעסיק השני עלול לנכות עד {Math.round(TAX_CONFIG.secondaryJobRate * 100)}% מס
                – בערך {money(r.coordinationSavings)} יותר בחודש הזה. תיאום מס עושים באתר רשות המסים.
              </Txt>
              <Button small label="להוסיף כמשימה" onPress={() => upsert('tasks', {
                id: newId(), title: 'לעשות תיאום מס באתר רשות המסים', date: today(), category: 'errand', boss: false, done: false, createdAt: new Date().toISOString(),
              })} style={{ alignSelf: 'flex-start' }} />
            </Card>
          ) : null}

          <SectionTitle action={<Button small variant="soft" icon="plus" label="עבודה" onPress={() => setJobSheet({ open: true, job: null })} />}>
            העבודות שלי
          </SectionTitle>
          {r.perJob.map(({ job, hours, gross }) => (
            <Pressable key={job.id} accessibilityRole="button" accessibilityLabel={`עריכה: ${job.name}`} onPress={() => setJobSheet({ open: true, job })}>
              <Row gap={12} style={{ backgroundColor: t.surface, borderRadius: 16, padding: 12 }}>
                <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: jobColor(job) }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="medium">{job.name}{job.isMain ? ' · עיקרית' : ''}</Txt>
                  <Txt size={12} muted>
                    {job.payType === 'hourly' ? `${hours} שעות · ${money(job.rate)} לשעה` : `משכורת חודשית`}
                  </Txt>
                </View>
                <Txt weight="bold">{money(gross)}</Txt>
              </Row>
            </Pressable>
          ))}

          <SectionTitle action={<Button small variant="soft" icon="plus" label="משמרת" onPress={() => setShiftSheet({ open: true, shift: null })} />}>
            משמרות החודש
          </SectionTitle>
          {shifts.length === 0 ? <Empty text="עוד אין משמרות בחודש הזה" /> : shifts.map((sh) => {
            const job = data.jobs.find((j) => j.id === sh.jobId);
            return (
              <Pressable key={sh.id} accessibilityRole="button" onPress={() => setShiftSheet({ open: true, shift: sh })}>
                <Row gap={10} style={{ backgroundColor: t.surface, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 }}>
                  <View style={{ width: 4, height: 28, borderRadius: 4, backgroundColor: jobColor(job) }} />
                  <Txt size={14} style={{ flex: 1 }}>{shortDate(sh.date)} · {job?.name ?? 'עבודה שנמחקה'}</Txt>
                  <Txt size={14} muted>{sh.hours} שע׳ · {xpLabel(XP.shift)}</Txt>
                </Row>
              </Pressable>
            );
          })}

          <Txt size={12} muted style={{ lineHeight: 18 }}>
            החישוב הוא הערכה לפי ערכי {TAX_CONFIG.year} (מדרגות מס, נקודות זיכוי, ביטוח לאומי ומס בריאות, פנסיה). התלוש שלך הוא הקובע.
          </Txt>
        </>
      )}

      <JobSheet visible={jobSheet.open} job={jobSheet.job} onClose={() => setJobSheet({ open: false, job: null })} />
      <ShiftSheet visible={shiftSheet.open} shift={shiftSheet.shift} onClose={() => setShiftSheet({ open: false, shift: null })} />
    </Screen>
  );

}

function localIso(): string {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 19);
}

function JobSheet({ visible, onClose, job }: { visible: boolean; onClose: () => void; job: Job | null }) {
  const { data, upsert, remove, theme: t } = useData();
  const [name, setName] = useState('');
  const [payType, setPayType] = useState<'hourly' | 'monthly'>('hourly');
  const [rate, setRate] = useState('');
  const [pension, setPension] = useState('6');
  const [studyFund, setStudyFund] = useState('0');
  const [isMain, setIsMain] = useState(true);
  const [color, setColor] = useState<string>('work');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName(job?.name ?? '');
    setPayType(job?.payType ?? 'hourly');
    setRate(job ? String(job.rate) : '');
    setPension(job ? String(job.pensionPct) : '6');
    setStudyFund(job ? String(job.studyFundPct) : '0');
    setIsMain(job ? job.isMain : data.jobs.length === 0);
    setColor(job?.color ?? JOB_COLORS[data.jobs.length % JOB_COLORS.length]);
    setError(null);
  }, [visible, job, data.jobs.length]);

  const num = (s: string) => Number(s.replace(',', '.'));

  const save = () => {
    if (!name.trim()) return setError('איך קוראים לעבודה?');
    if (!(num(rate) > 0)) return setError(payType === 'hourly' ? 'כמה משלמים לשעה?' : 'מה המשכורת החודשית ברוטו?');
    if (!(num(pension) >= 0 && num(pension) <= 10)) return setError('אחוז פנסיה בין 0 ל-10');
    if (!(num(studyFund) >= 0 && num(studyFund) <= 10)) return setError('אחוז קרן השתלמות בין 0 ל-10');
    const item: Job = {
      id: job?.id ?? newId(), name: name.trim(), payType, rate: num(rate), pensionPct: num(pension),
      studyFundPct: num(studyFund), isMain, color,
    };
    if (isMain) data.jobs.filter((j) => j.isMain && j.id !== item.id).forEach((j) => upsert('jobs', { ...j, isMain: false }));
    upsert('jobs', item);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={job ? 'עריכת עבודה' : 'עבודה חדשה'}>
      <Field label="שם העבודה" value={name} onChangeText={setName} placeholder="בית קפה" autoFocus={!job} />
      <Row gap={8}>
        <Chip label="לפי שעה" selected={payType === 'hourly'} onPress={() => setPayType('hourly')} />
        <Chip label="משכורת חודשית" selected={payType === 'monthly'} onPress={() => setPayType('monthly')} />
      </Row>
      <Field label={payType === 'hourly' ? 'שכר לשעה (ברוטו, ₪)' : 'משכורת חודשית (ברוטו, ₪)'} value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder={payType === 'hourly' ? '40' : '8000'} />
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Field flex label="פנסיה (%)" value={pension} onChangeText={setPension} keyboardType="decimal-pad" hint="בד״כ 6%" />
        <Field flex label="קרן השתלמות (%)" value={studyFund} onChangeText={setStudyFund} keyboardType="decimal-pad" hint="אם יש, בד״כ 2.5%" />
      </Row>
      <Toggle label="עבודה עיקרית" description="מקבלת את נקודות הזיכוי. בשאר העבודות כדאי תיאום מס" value={isMain} onChange={setIsMain} />
      <Txt weight="medium" size={14}>צבע</Txt>
      <Row gap={10}>
        {JOB_COLORS.map((c) => (
          <Pressable key={c} accessibilityRole="button" accessibilityLabel={`צבע ${c}`} accessibilityState={{ selected: color === c }} onPress={() => setColor(c)}
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.colors[c], borderWidth: 3, borderColor: color === c ? t.text : 'transparent' }} />
        ))}
      </Row>
      {error ? <Txt size={14} color={t.danger}>{error}</Txt> : null}
      <Button label="שמירה" onPress={save} />
      {job ? (
        <Button label="מחיקת העבודה" variant="danger" icon="trash" onPress={() => {
          remove('jobs', job.id);
          data.shifts.filter((x) => x.jobId === job.id).forEach((x) => remove('shifts', x.id));
          onClose();
        }} />
      ) : null}
    </Sheet>
  );
}

function ShiftSheet({ visible, onClose, shift }: { visible: boolean; onClose: () => void; shift: Shift | null }) {
  const { data, upsert, remove, theme: t } = useData();
  const [jobId, setJobId] = useState('');
  const [date, setDate] = useState('');
  const [hours, setHours] = useState('');
  const [error, setError] = useState<string | null>(null);
  const hourly = data.jobs.filter((j) => j.payType === 'hourly');

  useEffect(() => {
    if (!visible) return;
    setJobId(shift?.jobId ?? hourly[0]?.id ?? '');
    setDate(shortDate(shift?.date ?? today()));
    setHours(shift ? String(shift.hours) : '');
    setError(null);
  }, [visible, shift]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    if (!jobId) return setError('צריך לבחור עבודה');
    const d = parseUserDate(date, today(), false);
    if (!d) return setError('תאריך לא תקין');
    const h = Number(hours.replace(',', '.'));
    if (!(h > 0 && h <= 24)) return setError('כמה שעות? (עד 24)');
    upsert('shifts', { id: shift?.id ?? newId(), jobId, date: d, hours: h });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={shift ? 'עריכת משמרת' : 'משמרת חדשה'}>
      {hourly.length === 0 ? <Txt muted>משמרות הן לעבודות לפי שעה. צריך להוסיף עבודה כזאת קודם.</Txt> : null}
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {hourly.map((j) => <Chip key={j.id} label={j.name} selected={jobId === j.id} onPress={() => setJobId(j.id)} />)}
      </Row>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Field flex label="תאריך" value={date} onChangeText={setDate} placeholder="15.12" />
        <Field flex label="שעות" value={hours} onChangeText={setHours} keyboardType="decimal-pad" placeholder="5" />
      </Row>
      {error ? <Txt size={14} color={t.danger}>{error}</Txt> : null}
      <Button label="שמירה" onPress={save} disabled={hourly.length === 0} />
      {shift ? <Button label="מחיקה" variant="danger" icon="trash" onPress={() => { remove('shifts', shift.id); onClose(); }} /> : null}
    </Sheet>
  );
}

