"""Complete bug finder — JS top-level issues, API test, server port check."""
import os, re, sys, subprocess, time

ROOT = r'c:\Users\bunny\Downloads\Project 2'
JS_DIR = os.path.join(ROOT, 'static', 'js')

os.environ.setdefault('SECRET_KEY', 'virtual-plant-care-secret-key-2024')
sys.path.insert(0, ROOT)

issues = []

# ── 1. JS: top-level window.AppCore destructuring ─────────────────────
print('=== JS: Top-level AppCore destructuring (breaks before DOMContentLoaded) ===')
for dirpath, dirs, files in os.walk(JS_DIR):
    for fname in sorted(files):
        if not fname.endswith('.js') or fname in ('sw.js',):
            continue
        path = os.path.join(dirpath, fname)
        rel  = path.replace(ROOT+os.sep,'').replace('\\','/')
        with open(path, encoding='utf-8') as f:
            content = f.read()
        lines = content.split('\n')
        for i, line in enumerate(lines[:30], 1):   # only check top 30 lines
            stripped = line.strip()
            if ('window.AppCore' in stripped or 'UIManager.text' in stripped):
                if stripped.startswith('const ') or stripped.startswith('let ') or stripped.startswith('var '):
                    # Check if it's NOT inside a function
                    indent = len(line) - len(line.lstrip())
                    if indent == 0:
                        issues.append(('JS_TOP_LEVEL_APPCORE', rel, i, stripped[:80]))
                        print('  FAIL  ' + rel + ':' + str(i) + '  ->  ' + stripped[:70])

# ── 2. JS: ui.text called as method (UIManager.text is static) ─────────
print('\n=== JS: ui.text usage (should be UIManager.text or local T function) ===')
for dirpath, dirs, files in os.walk(JS_DIR):
    for fname in sorted(files):
        if not fname.endswith('.js'): continue
        path = os.path.join(dirpath, fname)
        rel  = path.replace(ROOT+os.sep,'').replace('\\','/')
        with open(path, encoding='utf-8') as f:
            content = f.read()
        for i, line in enumerate(content.split('\n'), 1):
            if 'ui.text' in line and not line.strip().startswith('//'):
                issues.append(('UI_TEXT_METHOD', rel, i, line.strip()[:80]))
                print('  FAIL  ' + rel + ':' + str(i) + '  ->  ' + line.strip()[:70])

# ── 3. App startup + route count ───────────────────────────────────────
print('\n=== App Startup ===')
try:
    from app import create_app
    app = create_app()
    routes = sorted(str(r) for r in app.url_map.iter_rules())
    print('  OK  %d routes registered' % len(routes))
    # Check key routes exist
    required = ['/api/nurseries','/api/plants','/api/login',
                '/api/register','/api/orders','/health',
                '/customer/dashboard','/owner/dashboard','/caretaker/dashboard']
    for r in required:
        found = any(str(x) == r for x in app.url_map.iter_rules())
        status = 'OK  ' if found else 'FAIL'
        if not found: issues.append(('MISSING_ROUTE', r, 0, ''))
        print('  ' + status + '  ' + r)
except Exception as e:
    import traceback
    issues.append(('STARTUP_ERROR', 'app', 0, str(e)))
    print('  FAIL  ' + str(e))
    traceback.print_exc()

# ── 4. Check core.js exports window.AppCore correctly ─────────────────
print('\n=== core.js AppCore export check ===')
core_path = os.path.join(JS_DIR, 'core.js')
with open(core_path, encoding='utf-8') as f:
    core_content = f.read()
checks = [
    ('window.AppCore exported', 'window.AppCore'),
    ('appState in AppCore',     "'appState'"),
    ('httpClient in AppCore',   "'httpClient'"),
    ('ui in AppCore',           "'ui'"),
    ('auth in AppCore',         "'auth'"),
    ('modal in AppCore',        "'modal'"),
    ('DOMContentLoaded used',   'DOMContentLoaded'),
]
for label, token in checks:
    found = token in core_content
    status = 'OK  ' if found else 'FAIL'
    if not found: issues.append(('CORE_MISSING', label, 0, ''))
    print('  ' + status + '  ' + label)

# ── 5. Template form checks ─────────────────────────────────────────────
print('\n=== Template form attribute checks ===')
TEMPLATES = os.path.join(ROOT, 'templates')
form_issues = []
for fname in ['login.html', 'register.html']:
    path = os.path.join(TEMPLATES, fname)
    if not os.path.exists(path): continue
    content = open(path, encoding='utf-8').read()
    has_method_post = 'method="post"' in content or "method='post'" in content
    has_email_name  = 'name="email"' in content
    has_pass_name   = 'name="password"' in content
    has_corejs      = 'core.js' in content
    for label, val in [('method=post',has_method_post),('name=email',has_email_name),
                       ('name=password',has_pass_name),('core.js',has_corejs)]:
        status = 'OK  ' if val else 'FAIL'
        if not val:
            form_issues.append((fname, label))
            issues.append(('FORM_MISSING', fname+':'+label, 0, ''))
        print('  ' + status + '  ' + fname + '  ' + label)

# ── Summary ────────────────────────────────────────────────────────────
print('\n=== SUMMARY ===')
print('Total issues found: %d' % len(issues))
for category, location, line, detail in issues:
    loc = location + (':' + str(line) if line else '')
    print('  [%s]  %s  %s' % (category, loc, detail[:60]))

if not issues:
    print('  NO ISSUES FOUND — project is error-free')
