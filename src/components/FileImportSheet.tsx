import React, { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Button, Chip, Row, Sheet, Txt } from './ui';
import { Icon } from './Icon';
import { PdfReader } from './PdfReader';
import { CATEGORIES } from './TaskSheet';
import { useData } from '../state/DataProvider';
import { newId } from '../state/storage';
import type { Task, TaskCategory } from '../state/types';
import { dayLetter, shortDate, today } from '../lib/dates';
import { base64ToBytes, bytesToBase64, FoundItem, findDatedItems, readFile } from '../lib/fileImport';

interface Row extends FoundItem {
  key: string;
  on: boolean;
  past: boolean;
  exists: boolean;
}

async function readBytes(asset: DocumentPicker.DocumentPickerAsset): Promise<Uint8Array> {
  if (Platform.OS === 'web' && asset.file) return new Uint8Array(await asset.file.arrayBuffer());
  const FileSystem = require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');
  return base64ToBytes(await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 }));
}

/**
 * Pick a file of almost any kind; every date in it becomes a suggested task.
 * Nothing is added until the person reviews the list.
 */
export function FileImportSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { data, theme: t, replaceAll } = useData();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [pdf, setPdf] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<TaskCategory>('general');

  useEffect(() => {
    if (!visible) return;
    setRows(null);
    setPdf(null);
    setBusy(false);
    setError(null);
    setCategory('general');
  }, [visible]);

  const show = (items: FoundItem[]) => {
    const day = today();
    const has = new Set(data.tasks.map((x) => `${x.date}|${x.title.trim()}`));
    setRows(
      items
        .map((it, i) => {
          const past = it.date < day;
          const exists = has.has(`${it.date}|${it.title.trim()}`);
          return { ...it, key: String(i), past, exists, on: !past && !exists };
        })
        .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '')),
    );
    setBusy(false);
  };

  const pick = async () => {
    setError(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setBusy(true);
      setFileName(asset.name);
      const bytes = await readBytes(asset);
      const r = readFile(asset.name, asset.mimeType, bytes, today());
      if ('needsPdf' in r) return setPdf(bytesToBase64(bytes));
      if ('error' in r) {
        setBusy(false);
        return setError(r.error);
      }
      show(r.items);
    } catch {
      setBusy(false);
      setError('לא הצלחתי לפתוח את הקובץ. כדאי לנסות שוב.');
    }
  };

  const onPdf = (r: { lines: string[] } | { error: string }) => {
    setPdf(null);
    if ('error' in r) {
      setBusy(false);
      return setError('לא הצלחתי לקרוא את ה־PDF. צריך חיבור לאינטרנט; ואם זה מסמך סרוק (תמונה), אין בו טקסט לקרוא.');
    }
    if (!r.lines.length) {
      setBusy(false);
      return setError('אין טקסט ב־PDF הזה – כנראה מסמך סרוק. סריקות עוד לא נתמכות.');
    }
    show(findDatedItems(r.lines, today()));
  };

  const chosen = rows?.filter((r) => r.on) ?? [];
  const toggle = (key: string) => setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, on: !r.on } : r)) ?? null);
  const setAll = (on: boolean) => setRows((rs) => rs?.map((r) => ({ ...r, on: on && !r.exists })) ?? null);

  const add = () => {
    const now = new Date().toISOString();
    const tasks: Task[] = chosen.map((r) => ({
      id: newId(), title: r.title, date: r.date, time: r.time, category, boss: false, done: false, createdAt: now,
    }));
    replaceAll({ ...data, tasks: [...data.tasks, ...tasks] });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="ייבוא מקובץ">
      {pdf ? <PdfReader base64={pdf} onDone={onPdf} /> : null}
      {!rows ? (
        <>
          <Txt size={14}>
            בוחרים קובץ – סילבוס, לוח מבחנים, סידור עבודה, הזמנה – וכל תאריך שכתוב בו הופך להצעה ליומן. לפני שמשהו נכנס, רואים את הרשימה ומסמנים מה להוסיף.
          </Txt>
          <Txt size={13} muted>נתמכים: PDF, Word ‏(docx), Excel ‏(xlsx), CSV, קובצי טקסט ולוח שנה ‏(ics).</Txt>
          {error ? <Txt size={14} color={t.danger}>{error}</Txt> : null}
          <Button label={busy ? `קוראים את ${fileName}…` : 'בחירת קובץ'} icon="calendar" disabled={busy} onPress={pick} />
        </>
      ) : rows.length === 0 ? (
        <>
          <Txt>לא מצאתי תאריכים ב־{fileName}.</Txt>
          <Txt size={13} muted>תאריכים נקראים בצורות כמו 24/12, ‏24.12.26, ‏24 בדצמבר או 2026-12-24.</Txt>
          <Button label="קובץ אחר" variant="soft" onPress={() => setRows(null)} />
        </>
      ) : (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt weight="bold">{rows.length} תאריכים ב־{fileName}</Txt>
            <Button small variant="ghost" label={chosen.length ? 'ניקוי' : 'בחירת כולם'} onPress={() => setAll(!chosen.length)} />
          </Row>
          <Txt weight="medium" size={14}>סוג</Txt>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {CATEGORIES.map((c) => (
              <Chip key={c.id} label={c.label} selected={category === c.id} onPress={() => setCategory(c.id)} />
            ))}
          </Row>
          {rows.map((r) => (
            <Pressable
              key={r.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: r.on }}
              accessibilityLabel={`${r.title}, ${shortDate(r.date)}`}
              onPress={() => toggle(r.key)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, opacity: r.past || r.exists ? 0.6 : 1 }}
            >
              <View style={{
                width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: r.on ? t.accent : t.muted,
                backgroundColor: r.on ? t.accent : 'transparent', alignItems: 'center', justifyContent: 'center',
              }}>
                {r.on ? <Icon name="check" size={14} color="#FFFFFF" strokeWidth={3} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="medium">{r.title}</Txt>
                <Txt size={13} muted>
                  {`${dayLetter(r.date)}׳ ${shortDate(r.date)}${r.time ? ` · ${r.time}` : ''}${r.exists ? ' · כבר ביומן' : r.past ? ' · עבר' : ''}`}
                </Txt>
              </View>
            </Pressable>
          ))}
          <Button label={chosen.length ? `הוספה ליומן (${chosen.length})` : 'לא נבחר כלום'} disabled={!chosen.length} onPress={add} />
          <Button label="קובץ אחר" variant="ghost" onPress={() => setRows(null)} />
        </>
      )}
    </Sheet>
  );
}
