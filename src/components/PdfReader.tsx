import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

/** pdf.js, loaded from a public CDN into a hidden page. */
export const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';

/**
 * The page reads the PDF's text layer and posts back its lines, top to bottom,
 * each line's pieces in reading order (right to left for Hebrew).
 */
export function pdfPage(base64: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<script src="${PDFJS}pdf.min.js"></script>
<script>
(function () {
  function post(msg) {
    var s = JSON.stringify(msg);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
    else parent.postMessage({ orbitPdf: s }, '*');
  }
  async function run() {
    if (!window.pdfjsLib) throw new Error('pdf.js did not load');
    pdfjsLib.GlobalWorkerOptions.workerSrc = '${PDFJS}pdf.worker.min.js';
    var b64 = ${JSON.stringify(base64)};
    var bin = atob(b64), data = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    var doc = await pdfjsLib.getDocument({ data: data }).promise;
    var lines = [];
    for (var p = 1; p <= Math.min(doc.numPages, 60); p++) {
      var page = await doc.getPage(p);
      var content = await page.getTextContent();
      var rows = {};
      content.items.forEach(function (it) {
        if (!it.str || !it.str.trim()) return;
        var y = Math.round(it.transform[5] / 3) * 3;
        (rows[y] = rows[y] || []).push(it);
      });
      Object.keys(rows).map(Number).sort(function (a, b) { return b - a; }).forEach(function (y) {
        var items = rows[y];
        var rtl = items.filter(function (it) { return it.dir === 'rtl'; }).length * 2 >= items.length;
        items.sort(function (a, b) { return rtl ? b.transform[4] - a.transform[4] : a.transform[4] - b.transform[4]; });
        var text = '';
        for (var k = 0; k < items.length; k++) {
          var it = items[k], prev = items[k - 1];
          if (prev) {
            var size = Math.hypot(it.transform[0], it.transform[1]) || 10;
            var gap = rtl ? prev.transform[4] - (it.transform[4] + it.width) : it.transform[4] - (prev.transform[4] + prev.width);
            if (gap > size * 0.15) text += gap > size * 1.5 ? ' · ' : ' ';
          }
          text += it.str;
        }
        lines.push(text.replace(/\\s+/g, ' ').trim());
      });
    }
    post({ type: 'pdf', lines: lines });
  }
  run().catch(function (e) { post({ type: 'error', message: String((e && e.message) || e) }); });
})();
</script></body></html>`;
}

type Result = { lines: string[] } | { error: string };

/** Hidden: reads the PDF once mounted and reports back. */
export function PdfReader({ base64, onDone }: { base64: string; onDone: (r: Result) => void }) {
  const html = React.useMemo(() => pdfPage(base64), [base64]);
  const done = React.useRef(false);
  const finish = React.useCallback(
    (r: Result) => {
      if (done.current) return;
      done.current = true;
      onDone(r);
    },
    [onDone],
  );
  const onMessage = React.useCallback(
    (raw: string) => {
      try {
        const msg = JSON.parse(raw) as { type: string; lines?: string[]; message?: string };
        if (msg.type === 'pdf') finish({ lines: msg.lines ?? [] });
        else finish({ error: msg.message ?? 'error' });
      } catch {
        finish({ error: 'bad message' });
      }
    },
    [finish],
  );

  useEffect(() => {
    const timer = setTimeout(() => finish({ error: 'timeout' }), 60000);
    if (Platform.OS !== 'web') return () => clearTimeout(timer);
    const listener = (e: MessageEvent) => {
      const s = (e.data as { orbitPdf?: string } | null)?.orbitPdf;
      if (typeof s === 'string') onMessage(s);
    };
    window.addEventListener('message', listener);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('message', listener);
    };
  }, [finish, onMessage]);

  if (Platform.OS === 'web') {
    return React.createElement('iframe', {
      srcDoc: html,
      title: 'pdf',
      sandbox: 'allow-scripts',
      style: { width: 1, height: 1, border: 0, position: 'absolute', opacity: 0 },
    });
  }
  const Browser = WebView as unknown as React.ComponentType<Record<string, unknown>>;
  return (
    <View style={{ width: 1, height: 1, position: 'absolute', opacity: 0 }}>
      <Browser
        source={{ html, baseUrl: 'https://cdn.jsdelivr.net/' }}
        originWhitelist={['*']}
        javaScriptEnabled
        onMessage={(e: { nativeEvent: { data: string } }) => onMessage(e.nativeEvent.data)}
      />
    </View>
  );
}
