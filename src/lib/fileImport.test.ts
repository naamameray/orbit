/// <reference types="jest" />
import { strToU8, zipSync } from 'fflate';
import { base64ToBytes, bytesToBase64, csvLines, decodeText, docxLines, findDatedItems, readFile, xlsxLines } from './fileImport';

const today = '2026-12-16';
const pick = (items: { title: string; date: string; time?: string }[]) => items.map((i) => [i.title, i.date, i.time ?? '']);

describe('findDatedItems', () => {
  it('reads common Hebrew date forms and titles', () => {
    const items = findDatedItems(
      [
        'סילבוס – רשתות מחשבים',
        'הגשת תרגיל 1: 24/12/2026',
        'בוחן אמצע – 12.1 בשעה 10:00',
        'מבחן מועד א׳ ב־3 בפברואר 2027, 09:00',
        'יום ג׳ 5.1 – הרצאה אורחת',
      ],
      today,
    );
    expect(pick(items)).toEqual([
      ['הגשת תרגיל 1', '2026-12-24', ''],
      ['בוחן אמצע', '2027-01-12', '10:00'],
      ['מבחן מועד א׳', '2027-02-03', '09:00'],
      ['הרצאה אורחת', '2027-01-05', ''],
    ]);
  });

  it('splits a line with several dates', () => {
    const items = findDatedItems(['הגשה 1 – 10/1, הגשה 2 – 24/1, הגשה 3 – 7/2'], today);
    expect(items.map((i) => [i.title, i.date])).toEqual([
      ['הגשה 1', '2027-01-10'],
      ['הגשה 2', '2027-01-24'],
      ['הגשה 3', '2027-02-07'],
    ]);
  });

  it('takes the heading when a row is only a date', () => {
    const items = findDatedItems(['פגישות עם המנחה', '20/12/2026 14:30'], today);
    expect(pick(items)).toEqual([['פגישות עם המנחה', '2026-12-20', '14:30']]);
  });

  it('ignores times, decimals and points that look like dates', () => {
    expect(findDatedItems(['שיעור בשעה 9:30', 'משקל 3.5 נקודות', 'מחיר 12.5 ₪', 'ציון 85%'], today)).toEqual([]);
  });

  it('places dates without a year near today', () => {
    // In December, "3.10" (October) is two months ago: this academic year, not next October.
    const items = findDatedItems(['פתיחת שנה 3.10', 'סוף סמסטר 30.1'], today);
    expect(items.map((i) => i.date)).toEqual(['2026-10-03', '2027-01-30']);
  });

  it('reads English dates', () => {
    const items = findDatedItems(['Project proposal due Jan 8, 2027', '15 February – final report'], today);
    expect(items.map((i) => [i.title, i.date])).toEqual([
      ['Project proposal', '2027-01-08'],
      ['final report', '2027-02-15'],
    ]);
  });
});

describe('file formats', () => {
  it('reads Word paragraphs and table rows', () => {
    const xml =
      '<w:document><w:body>' +
      '<w:p><w:r><w:t>לוח זמנים</w:t></w:r></w:p>' +
      '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>מטלה</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>תאריך</w:t></w:r></w:p></w:tc></w:tr>' +
      '<w:tr><w:tc><w:p><w:r><w:t>דו"ח מעבדה</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>28/12/2026</w:t></w:r></w:p></w:tc></w:tr></w:tbl>' +
      '<w:p><w:r><w:t>הגשה סופית 15.2.27</w:t></w:r></w:p>' +
      '</w:body></w:document>';
    const bytes = zipSync({ 'word/document.xml': strToU8(xml) });
    expect(docxLines(bytes)).toEqual(['לוח זמנים', 'מטלה · תאריך', 'דו"ח מעבדה · 28/12/2026', 'הגשה סופית 15.2.27']);
    const r = readFile('syllabus.docx', null, bytes, today);
    expect('items' in r && r.items.map((i) => [i.title, i.date])).toEqual([
      ['דו"ח מעבדה', '2026-12-28'],
      ['הגשה סופית', '2027-02-15'],
    ]);
  });

  it('reads Excel rows with real date cells', () => {
    const files = {
      'xl/sharedStrings.xml': strToU8('<sst><si><t>משמרת</t></si><si><t>ישיבת צוות</t></si></sst>'),
      'xl/styles.xml': strToU8('<styleSheet><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="20"/></cellXfs></styleSheet>'),
      'xl/worksheets/sheet1.xml': strToU8(
        '<worksheet><sheetData>' +
          '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" s="1"><v>46386</v></c><c r="C1" s="2"><v>0.375</v></c></row>' +
          '<row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" s="1"><v>46393</v></c><c r="C2"><v>7</v></c></row>' +
          '<row r="3"><c r="A3" t="s"><v>1</v></c><c r="B3" s="1"><v>46384.75</v></c></row>' +
          '</sheetData></worksheet>',
      ),
    };
    const bytes = zipSync(files);
    expect(xlsxLines(bytes)).toEqual(['משמרת · 30/12/2026 · 09:00', 'ישיבת צוות · 6/1/2027 · 7', 'ישיבת צוות · 28/12/2026 18:00']);
    const r = readFile('shifts.xlsx', null, bytes, today);
    expect('items' in r && pick(r.items)).toEqual([
      ['משמרת', '2026-12-30', '09:00'],
      ['ישיבת צוות · 7', '2027-01-06', ''],
      ['ישיבת צוות', '2026-12-28', '18:00'],
    ]);
  });

  it('reads CSV and Hebrew Windows-1255 text', () => {
    expect(csvLines('נושא,תאריך\n"פגישה, חשובה",1/1/2027')).toEqual(['נושא · תאריך', 'פגישה, חשובה · 1/1/2027']);
    // "מבחן" in Windows-1255
    expect(decodeText(new Uint8Array([0xee, 0xe1, 0xe7, 0xef]))).toBe('מבחן');
  });

  it('round-trips base64', () => {
    const bytes = strToU8('שלום, Orbit!');
    expect(Array.from(base64ToBytes(bytesToBase64(bytes)))).toEqual(Array.from(bytes));
  });

  it('asks for the PDF reader and turns images away', () => {
    expect(readFile('a.pdf', null, new Uint8Array(), today)).toEqual({ needsPdf: true });
    expect('error' in readFile('a.jpg', null, new Uint8Array(), today)).toBe(true);
  });
});
