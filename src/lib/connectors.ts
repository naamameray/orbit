/**
 * Scripts that run inside the in-app login window, in the page of the site
 * itself, after the user has signed in there. They use the session the user
 * created, read only, and post what they found back to the app. The user's
 * password never passes through the app.
 */

export type ConnectorId = 'moodle' | 'levnet';

export const LEVNET_URL = 'https://levnet.jct.ac.il';

/** Known Moodle sites, offered as one-tap choices. Any other address can be typed in. */
export const MOODLE_PRESETS = [
  { name: 'המרכז האקדמי לב', url: 'https://moodle.jct.ac.il' },
];

export function normalizeSite(input: string): string | null {
  let s = input.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return null;
    const path = u.pathname.replace(/\/(login\/index\.php|my\/?|index\.php)?$/i, '').replace(/\/$/, '');
    return `${u.origin}${path}`;
  } catch {
    return null;
  }
}

/** Messages the scripts send back. */
export type ConnectorMessage =
  | { type: 'status'; state: 'login' | 'syncing'; detail?: string }
  | { type: 'progress'; text: string }
  | { type: 'moodle'; snapshot: unknown }
  | { type: 'levnet'; snapshot: unknown }
  | { type: 'error'; message: string };

const POST = `function post(m){ try { window.ReactNativeWebView.postMessage(JSON.stringify(m)); } catch (e) {} }`;

export const MOODLE_SCRIPT = `
(function () {
  ${POST}
  if (window.__orbitRunning) return;
  var M = window.M;
  var loggedIn = M && M.cfg && M.cfg.sesskey && document.body && !document.body.classList.contains('notloggedin')
    && !/\\/login\\//.test(location.pathname);
  if (!loggedIn) { post({ type: 'status', state: 'login' }); return; }
  window.__orbitRunning = true;
  post({ type: 'status', state: 'syncing' });
  var base = M.cfg.wwwroot, sk = M.cfg.sesskey;

  function ajax(method, args) {
    return fetch(base + '/lib/ajax/service.php?sesskey=' + sk + '&info=' + method, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ index: 0, methodname: method, args: args }])
    }).then(function (r) { return r.json(); }).then(function (res) {
      var x = Array.isArray(res) ? res[0] : res;
      if (!x || x.error) throw new Error(method + ': ' + ((x && x.exception && x.exception.message) || 'error'));
      return x.data;
    });
  }

  function text(el) {
    if (!el) return '';
    var c = el.cloneNode(true);
    c.querySelectorAll('.accesshide, .sr-only, .visually-hidden').forEach(function (n) { n.remove(); });
    return (c.textContent || '').replace(/\\s+/g, ' ').trim();
  }

  function contents(course) {
    return fetch(base + '/course/view.php?id=' + course.id, { credentials: 'same-origin' })
      .then(function (r) { return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var sections = [];
        doc.querySelectorAll('li.section, [data-for="section"]').forEach(function (sec) {
          if (sec.parentElement && sec.parentElement.closest('li.section, [data-for="section"]')) return;
          var name = text(sec.querySelector('[data-for="section_title"], .sectionname, h3'));
          var items = [];
          sec.querySelectorAll('li.activity, [data-for="cmitem"]').forEach(function (act) {
            if (act.parentElement && act.parentElement.closest('li.activity, [data-for="cmitem"]')) return;
            var kind = ((act.className || '').match(/modtype_(\\w+)/) || [])[1] || '';
            if (kind === 'label' || kind === 'subsection') return;
            var a = act.querySelector('a.aalink, .activityname a, .activityinstance a');
            var nm = text(act.querySelector('.instancename, .activityname')) || text(a);
            if (nm) items.push({ name: nm.slice(0, 200), url: a ? a.href : undefined, kind: kind });
          });
          if (name || items.length) sections.push({ name: name.slice(0, 200), items: items.slice(0, 200) });
        });
        return sections;
      })
      .catch(function () { return []; });
  }

  (async function () {
    try {
      // Every course, past ones too (the app sorts them into semesters).
      var courses = [];
      var kinds = ['allincludinghidden', 'all', 'inprogress'];
      for (var k = 0; k < kinds.length && !courses.length; k++) {
        try {
          var list = await ajax('core_course_get_enrolled_courses_by_timeline_classification', {
            offset: 0, limit: 0, classification: kinds[k], sort: 'fullname', customfieldname: '', customfieldvalue: ''
          });
          courses = (list && list.courses) || [];
        } catch (e) {}
      }
      // Newest first; materials are read only for the newest ones, to keep the sync quick.
      courses.sort(function (a, b) { return (b.startdate || 0) - (a.startdate || 0); });
      var WITH_MATERIALS = 25;

      var now = Math.floor(Date.now() / 1000);
      var from = now - 7 * 86400, to = now + 150 * 86400;
      var events = [], after = 0;
      for (var page = 0; page < 6; page++) {
        var args = { timesortfrom: from, timesortto: to, limitnum: 50, limittononsuspendedevents: true };
        if (after) args.aftereventid = after;
        var res = await ajax('core_calendar_get_action_events_by_timesort', args);
        var evs = (res && res.events) || [];
        events = events.concat(evs);
        if (evs.length < 50) break;
        after = evs[evs.length - 1].id;
      }

      var out = [];
      for (var i = 0; i < courses.length; i++) {
        var c = courses[i];
        if (i < WITH_MATERIALS) post({ type: 'progress', text: 'קורס ' + (i + 1) + ' מתוך ' + Math.min(courses.length, WITH_MATERIALS) });
        out.push({ id: c.id, name: c.fullname || c.shortname || '', shortname: c.shortname, idnumber: c.idnumber, category: c.coursecategory, start: c.startdate, end: c.enddate, url: c.viewurl || (base + '/course/view.php?id=' + c.id), sections: i < WITH_MATERIALS ? await contents(c) : null });
      }

      post({ type: 'moodle', snapshot: {
        site: base, from: from, to: to, courses: out,
        events: events.map(function (e) {
          return { id: e.id, name: e.name || '', courseId: e.course ? e.course.id : e.courseid,
            courseName: e.course ? e.course.fullname : '', timesort: e.timesort, url: e.url, modulename: e.modulename };
        })
      } });
    } catch (e) {
      window.__orbitRunning = false;
      post({ type: 'error', message: String((e && e.message) || e) });
    }
  })();
})();
true;
`;

export const LEVNET_SCRIPT = `
(function () {
  ${POST}
  if (window.__orbitRunning) return;
  if (/\\/Login\\//i.test(location.pathname) || location.hostname.indexOf('levnet') < 0) { post({ type: 'status', state: 'login' }); return; }
  window.__orbitRunning = true;

  function call(handler, action, body) {
    return fetch('/api/' + handler + '.ashx?action=' + action, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json;charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/plain, */*' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      if (r.status === 401 || r.status === 403 || /Login\\.aspx/i.test(r.url)) throw new Error('login');
      return r.text();
    }).then(function (t) {
      try { return JSON.parse(t); } catch (e) { throw new Error('login'); }
    });
  }

  (async function () {
    try {
      var paged = { selectedAcademicYear: null, selectedSemester: null, current: 1, pageSize: 200 };
      var tests = await call('student/Tests', 'LoadTests', paged);
      post({ type: 'status', state: 'syncing' });
      var grades = null;
      try { grades = await call('student/grades', 'LoadGrades', paged); } catch (e) {}
      post({ type: 'levnet', snapshot: { tests: tests, grades: grades } });
    } catch (e) {
      window.__orbitRunning = false;
      if (String(e && e.message) === 'login') post({ type: 'status', state: 'login' });
      else post({ type: 'error', message: String((e && e.message) || e) });
    }
  })();
})();
true;
`;
