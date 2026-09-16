/**
 * The page the emailed reset link opens.
 *
 * Deliberately one self-contained string: no template engine, no build step, no
 * static-asset pipeline. It exists so the reset flow is complete without a web
 * app — point PASSWORD_RESET_URL at the real front end and this becomes dead
 * weight you can delete.
 *
 * It posts to the same API that served it, so there is no CORS surface and no
 * hard-coded host.
 */
export function resetPasswordPage(apiPrefix: string): string {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- The token is in the URL; do not leak it to anything the page links out to. -->
<meta name="referrer" content="no-referrer">
<title>Set a new password</title>
<style>
  :root { color-scheme: light dark; --bg:#fff; --fg:#071B33; --muted:#6b7280; --line:#e5e7eb; --accent:#F42F59; --err:#b91c1c; --ok:#047857; }
  @media (prefers-color-scheme: dark) { :root { --bg:#0f172a; --fg:#f1f5f9; --muted:#94a3b8; --line:#1e293b; } }
  * { box-sizing: border-box; }
  body { margin:0; min-height:100vh; display:grid; place-items:center; padding:24px;
         font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--fg); }
  .card { width:100%; max-width:400px; }
  h1 { font-size:22px; margin:0 0 6px; }
  p.sub { margin:0 0 24px; color:var(--muted); }
  label { display:block; font-weight:600; font-size:13px; margin:16px 0 6px; }
  input { width:100%; padding:12px 14px; font-size:15px; border:1px solid var(--line); border-radius:10px;
          background:transparent; color:var(--fg); }
  input:focus { outline:2px solid var(--accent); outline-offset:1px; border-color:transparent; }
  button { width:100%; margin-top:24px; padding:13px; font-size:15px; font-weight:600; color:#fff;
           background:var(--accent); border:0; border-radius:999px; cursor:pointer; }
  button[disabled] { opacity:.55; cursor:not-allowed; }
  .msg { margin-top:18px; padding:12px 14px; border-radius:10px; font-size:14px; display:none; }
  .msg.err { display:block; background:rgba(185,28,28,.1); color:var(--err); }
  .msg.ok  { display:block; background:rgba(4,120,87,.1); color:var(--ok); }
  .hint { margin-top:8px; font-size:13px; color:var(--muted); }
</style>
</head>
<body>
<main class="card">
  <h1>Set a new password</h1>
  <p class="sub">Choose a password with at least 8 characters.</p>

  <form id="form" novalidate>
    <label for="pw">New password</label>
    <input id="pw" type="password" autocomplete="new-password" minlength="8" maxlength="72" required>

    <label for="confirm">Confirm password</label>
    <input id="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="72" required>

    <button id="submit" type="submit">Update password</button>
  </form>

  <div id="msg" class="msg"></div>
  <p class="hint" id="hint"></p>
</main>

<script>
(function () {
  var token = new URLSearchParams(location.search).get('token');
  var form = document.getElementById('form');
  var msg = document.getElementById('msg');
  var hint = document.getElementById('hint');
  var submit = document.getElementById('submit');

  function show(kind, text) { msg.className = 'msg ' + kind; msg.textContent = text; }

  // A link opened without a token is not worth a round trip.
  if (!token) {
    form.style.display = 'none';
    show('err', 'This link is missing its token. Request a new reset email.');
    return;
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var pw = document.getElementById('pw').value;
    var confirm = document.getElementById('confirm').value;

    // Same rules the API enforces — checked here only to save a round trip.
    if (pw.length < 8) return show('err', 'Password must be at least 8 characters.');
    if (pw !== confirm) return show('err', 'Passwords do not match.');

    submit.disabled = true;
    show('ok', 'Updating…');

    fetch('${apiPrefix}/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // confirm is checked above, in the form where it belongs — the API has
      // no use for a second copy of the password.
      body: JSON.stringify({ token: token, newPassword: pw })
    })
      .then(function (r) { return r.json().then(function (body) { return { ok: r.ok, body: body }; }); })
      .then(function (res) {
        if (!res.ok) {
          submit.disabled = false;
          var errors = res.body && res.body.errors;
          show('err', (errors && errors.length ? errors.join(' ') : (res.body && res.body.message)) || 'Something went wrong.');
          return;
        }
        form.style.display = 'none';
        show('ok', 'Your password has been updated.');
        hint.textContent = 'You have been signed out everywhere. Open the app and sign in with your new password.';
      })
      .catch(function () {
        submit.disabled = false;
        show('err', 'Could not reach the server. Please try again.');
      });
  });
})();
</script>
</body>
</html>`;
}
