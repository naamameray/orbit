import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import type { WebViewProps } from 'react-native-webview';

// The package's class typings do not line up with React 19's; the component itself is fine.
const Browser = WebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebView> }>;
import { Button, Card, IconButton, Row, Txt } from '../components/ui';
import { useData, useWords } from '../state/DataProvider';
import { newId } from '../state/storage';
import { COURSE_COLORS } from '../components/study/common';
import { ConnectorId, ConnectorMessage, LEVNET_URL, LEVNET_SCRIPT, MOODLE_SCRIPT } from '../lib/connectors';
import { applyMoodle, applyPortal, MoodleSnapshot, PortalSnapshot, SyncSummary } from '../lib/lms';

type Phase = 'login' | 'syncing' | 'done' | 'error';

function summaryText(source: ConnectorId, s: SyncSummary): string {
  const parts: string[] = [];
  if (source === 'moodle') {
    if (s.added) parts.push(`${s.added} מטלות חדשות`);
    if (s.newCourses) parts.push(`${s.newCourses} קורסים חדשים`);
    if (s.updated) parts.push(`${s.updated} תאריכים עודכנו`);
    if (s.completed) parts.push(`${s.completed} מטלות סומנו כהוגשו`);
  } else {
    if (s.exams) parts.push(`${s.exams} מבחנים חדשים`);
    if (s.updated) parts.push(`${s.updated} מבחנים עודכנו`);
    if (s.grades) parts.push(`${s.grades} ציונים`);
  }
  return parts.length ? parts.join(' · ') : 'הכול כבר מעודכן ✦';
}

/**
 * The in-app login window. The user signs in on the site's own page; after
 * that a read-only script collects the data and hands it to the app.
 * With `url`, it just shows that page (a Moodle file or assignment) signed in.
 */
export default function ConnectScreen() {
  const params = useLocalSearchParams<{ source?: string; url?: string }>();
  const source: ConnectorId = params.source === 'levnet' ? 'levnet' : 'moodle';
  const viewOnly = typeof params.url === 'string' && params.url.length > 0;
  const { data, theme: t, replaceAll } = useData();
  const w = useWords();
  const dataRef = useRef(data);
  dataRef.current = data;
  const web = useRef<WebView>(null);
  const [phase, setPhase] = useState<Phase>('login');
  const [progress, setProgress] = useState('');
  const [summary, setSummary] = useState('');
  const [error, setError] = useState('');

  const site = source === 'moodle' ? data.settings.moodleSite : LEVNET_URL;
  const start = viewOnly ? String(params.url) : source === 'moodle' ? `${site}/my/` : `${LEVNET_URL}/Student/Default.aspx`;
  const script = source === 'moodle' ? MOODLE_SCRIPT : LEVNET_SCRIPT;
  const title = source === 'moodle' ? 'מודל' : 'לב נט';

  useEffect(() => {
    if (source === 'moodle' && !site && !viewOnly) router.back();
  }, [source, site, viewOnly]);

  if (Platform.OS === 'web') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg, padding: 20, gap: 16 }}>
        <Txt weight="bold" size={22}>החיבור עובד באפליקציה</Txt>
        <Txt>הכניסה ל{title} נעשית בחלון בתוך אפליקציית האנדרואיד. מה שהיא קוראת מופיע גם כאן באתר.</Txt>
        <Button label="חזרה" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: ConnectorMessage;
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === 'status') {
      if (phase !== 'done') setPhase(msg.state);
    } else if (msg.type === 'progress') {
      setProgress(msg.text);
    } else if (msg.type === 'error') {
      setError(msg.message);
      setPhase('error');
    } else if (msg.type === 'moodle') {
      const r = applyMoodle(dataRef.current, msg.snapshot as MoodleSnapshot, new Date(), newId, (i) => COURSE_COLORS[i % COURSE_COLORS.length]);
      replaceAll(r.data);
      setSummary(summaryText('moodle', r.summary));
      setPhase('done');
    } else if (msg.type === 'levnet') {
      const r = applyPortal(dataRef.current, msg.snapshot as PortalSnapshot, new Date(), newId);
      replaceAll(r.data);
      setSummary(summaryText('levnet', r.summary));
      setPhase('done');
    }
  };

  const retry = () => {
    setError('');
    setPhase('syncing');
    web.current?.injectJavaScript('window.__orbitRunning = false; true;');
    web.current?.injectJavaScript(script);
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: t.bg }}>
      <Row style={{ paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'space-between' }}>
        <Txt weight="bold" size={18}>{viewOnly ? title : `חיבור ל${title}`}</Txt>
        <IconButton icon="close" label="סגירה" onPress={() => router.back()} />
      </Row>
      {!viewOnly && phase === 'login' ? (
        <Txt size={13} muted style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          {w('היכנסי', 'היכנס', 'נכנסים')} כרגיל, עם האימות הדו־שלבי. הסיסמה נשארת אצל {title} – האפליקציה לא רואה אותה.
        </Txt>
      ) : null}
      <View style={{ flex: 1 }}>
        <Browser
          ref={web}
          source={{ uri: start }}
          originWhitelist={['https://*']}
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          domStorageEnabled
          javaScriptEnabled
          setSupportMultipleWindows={false}
          onMessage={onMessage}
          onLoadEnd={() => {
            if (!viewOnly && phase !== 'done') web.current?.injectJavaScript(script);
          }}
          startInLoadingState
          renderLoading={() => (
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator color={t.accent} />
            </View>
          )}
        />
      </View>
      {!viewOnly && phase !== 'login' ? (
        <View style={{ padding: 16 }}>
          <Card>
            {phase === 'syncing' ? (
              <Row gap={10}>
                <ActivityIndicator color={t.accent} />
                <Txt weight="medium">{progress || `קריאת נתונים מ${title}…`}</Txt>
              </Row>
            ) : phase === 'done' ? (
              <>
                <Txt weight="bold" size={17}>✓ סונכרן</Txt>
                <Txt>{summary}</Txt>
                <Button label="סיום" onPress={() => router.back()} />
              </>
            ) : (
              <>
                <Txt weight="bold" color={t.danger}>משהו לא הצליח</Txt>
                <Txt size={13} muted ltr>{error}</Txt>
                <Row gap={8}>
                  <Button small label="לנסות שוב" onPress={retry} style={{ flex: 1 }} />
                  <Button small variant="ghost" label="סגירה" onPress={() => router.back()} />
                </Row>
              </>
            )}
          </Card>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
