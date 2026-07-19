import requests

base = 'http://127.0.0.1:5000'

# 1. Check JS files don't have top-level AppCore destructuring
for jsfile in ['plants.js', 'nurseries.js']:
    r = requests.get(f'{base}/static/js/{jsfile}')
    first500 = r.text[:500]
    bad = "const { " in first500 and "window.AppCore" in first500
    print(f'{jsfile}: top-level destructure = {"FAIL (still there)" if bad else "OK (fixed)"}')
    # Check DOMContentLoaded wraps the AppCore access
    good = 'DOMContentLoaded' in r.text and '({ httpClient' in r.text
    print(f'{jsfile}: DOMContentLoaded wrap = {"OK" if good else "FAIL"}')
    print()

# 2. Check the containers exist in HTML
for path, container in [('/plants','plantsContainer'), ('/nurseries','nurseriesContainer')]:
    r = requests.get(base + path)
    has_container = container in r.text
    has_corejs    = 'core.js' in r.text
    has_pagejs    = (path.strip('/') + '.js') in r.text
    print(f'{path}: container={has_container}  core.js={has_corejs}  page.js={has_pagejs}')

# 3. Quick API check
r = requests.get(base + '/api/plants')
p_count = len(r.json().get('data', []))
r2 = requests.get(base + '/api/nurseries')
n_data = r2.json().get('data', [])
n_count = len(n_data)
print(f'\nAPI plants: {p_count}  nurseries: {n_count}')
print('Nursery plant_counts:', [(n['name'], n['plant_count']) for n in n_data])
