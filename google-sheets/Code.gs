/**
 * Data office leaderboard, stored in this Google Sheet.
 * Deploy: Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone.
 * Scores go to the "Scores" tab (public on the leaderboard: name, persona, score, stage).
 * Emails go to the "Emails" tab and are never returned by the web app.
 */
const STAGES = ['Data chaos', 'Reactive', 'Governed', 'Insight-driven', 'AI-native'];
const GAME_URL = 'https://rimfartat-datagov.github.io/seriousgame/';

function sheet_(name, header) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(header); sh.setFrozenRows(1); }
  return sh;
}
const scores_ = () => sheet_('Scores', ['id', 'time', 'nickname', 'persona', 'role', 'score', 'stage', 'rank', 'decisions', 'incidents']);
const emails_ = () => sheet_('Emails', ['time', 'email', 'nickname', 'score id']);

// Text that starts with = + - @ would run as a formula in the sheet: neutralise it.
const safe_ = (v, max) => { let s = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); return /^[=+\-@]/.test(s) ? "'" + s : s; };
const num_ = (v, lo, hi) => { const n = Number(v); if (!isFinite(n) || n < lo || n > hi) throw new Error('bad number'); return n; };
const out_ = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const esc_ = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function doGet(e) {
  const n = Math.min(50, Math.max(1, Number((e && e.parameter && e.parameter.top) || 20)));
  const v = scores_().getDataRange().getValues().slice(1);
  const rows = v.map((r) => ({ id: r[0], nickname: String(r[2]).replace(/^'/, ''), persona: r[3], role: r[4], score: Number(r[5]), stage: r[6], t: new Date(r[1]).getTime() }))
    .sort((a, b) => b.score - a.score || a.t - b.t).slice(0, n)
    .map(({ t, ...r }) => r);
  return out_({ ok: true, rows });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const d = JSON.parse(e.postData.contents);
    const nickname = safe_(d.nickname, 24);
    if (nickname.replace(/^'/, '').length < 2) throw new Error('name');
    const stage = String(d.stage);
    if (STAGES.indexOf(stage) < 0) throw new Error('stage');
    const id = Utilities.getUuid();
    const row = [id, new Date(), nickname, safe_(d.persona, 40), safe_(d.role, 40), Math.round(num_(d.score, 0, 100) * 10) / 10, stage,
      num_(d.rank, 1, 5), num_(d.decisions, 0, 12), num_(d.incidents, 0, 30)];
    scores_().appendRow(row);

    let emailed = false;
    const email = String(d.email || '').trim();
    if (email && /^[^\s@]{1,64}@[^\s@]{1,253}\.[^\s@]{2,}$/.test(email) && email.length <= 254 && MailApp.getRemainingDailyQuota() > 0) {
      emails_().appendRow([new Date(), safe_(email, 254), nickname, id]);
      const list = (Array.isArray(d.decisions_log) ? d.decisions_log : []).slice(0, 12).map((x) =>
        '<li style="margin:0 0 10px"><span style="color:#6b6fa8;font-size:12px">' + esc_(String(x.a || '').slice(0, 40)) + '</span><br><b>' +
        esc_(String(x.c || '').slice(0, 120)) + '</b><br><span style="color:#4a4f8c">' + esc_(String(x.w || '').slice(0, 160)) + '</span></li>').join('');
      MailApp.sendEmail({
        to: email,
        subject: 'Your Data office result: ' + stage + ' (' + row[5] + ')',
        name: 'Data office',
        htmlBody: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1b1f5c">' +
          '<h1 style="font-size:24px;margin:0 0 4px">You reached ' + esc_(stage) + '</h1>' +
          '<p style="margin:0 0 14px;color:#4a4f8c">' + esc_(nickname.replace(/^'/, '')) + ' · ' + esc_(row[3]) + ', ' + esc_(row[4]) + '</p>' +
          '<p style="font-size:17px">Data-driven index <b>' + row[5] + '</b> · rank ' + row[7] + ' of 5 · ' + row[9] + ' incidents from shortcuts</p>' +
          '<h2 style="font-size:17px">Your decisions and the lesson</h2><ol style="padding-left:18px">' + list + '</ol>' +
          '<p><a href="' + GAME_URL + '">Play again</a></p>' +
          '<p style="color:#6b6fa8;font-size:12px">You received this because you asked for your Data office results. Nothing else will be sent.</p></div>'
      });
      emailed = true;
    }
    return out_({ ok: true, id, emailed });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}
