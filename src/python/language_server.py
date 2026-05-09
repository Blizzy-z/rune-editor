"""
Flux language server — provides autocomplete and diagnostics for .flx files.
Runs on localhost:7700, called by Monaco via fetch from the renderer.
"""
import json
import re
from http.server import BaseHTTPRequestHandler, HTTPServer

KEYWORDS = [
    'mesh', 'bone', 'animate', 'frame', 'material', 'scene',
    'import', 'export', 'bind', 'easing', 'weights', 'constraint',
    'camera', 'light', 'group', 'shader', 'texture', 'uv'
]

FORMATS = ['gltf', 'glb', 'fbx', 'obj', 'usd', 'dae', 'stl', 'ply']
EASINGS = ['smooth', 'linear', 'bezier', 'elastic', 'bounce', 'step']

PROPERTIES = {
    'mesh':     ['vertices', 'faces', 'material', 'uv', 'smooth'],
    'bone':     ['root', 'tail', 'parent', 'roll', 'length'],
    'animate':  ['frame', 'easing', 'loop', 'fps'],
    'material': ['color', 'roughness', 'metallic', 'emissive', 'texture', 'normal_map', 'opacity'],
    'camera':   ['position', 'target', 'fov', 'near', 'far'],
    'light':    ['position', 'color', 'intensity', 'type', 'angle', 'decay'],
    'scene':    ['background', 'fog', 'ambient'],
}

def validate_flux(source: str) -> list:
    """Return a list of diagnostic dicts for the given Flux source."""
    errors = []
    lines = source.splitlines()
    open_blocks = []

    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped or stripped.startswith('#'):
            continue

        # Check for block openers
        for kw in ['mesh', 'bone', 'animate', 'material', 'camera', 'light', 'scene', 'group']:
            if re.match(rf'^{kw}\s+"', stripped):
                open_blocks.append((kw, i))
                break

        # Check import/export arrows
        if stripped.startswith('import') and '←' not in stripped:
            errors.append({
                'line': i, 'col': 0,
                'message': 'import statement missing ← arrow. Use: import obj ← "path"',
                'severity': 'warning'
            })
        if stripped.startswith('export') and '→' not in stripped:
            errors.append({
                'line': i, 'col': 0,
                'message': 'export statement missing → arrow. Use: export gltf → "path"',
                'severity': 'warning'
            })

        # Check frame lines have colon
        if re.match(r'^\s*frame\s+\d+\s+', stripped) and ':' not in stripped:
            errors.append({
                'line': i, 'col': 0,
                'message': 'frame statement should use colon: frame 0: property = value',
                'severity': 'error'
            })

    return errors


def get_completions(source: str, line: int, col: int) -> list:
    """Return completion suggestions based on cursor position."""
    lines = source.splitlines()
    current_line = lines[line] if line < len(lines) else ''
    prefix = current_line[:col].strip()

    completions = []

    # If inside a block, suggest properties
    for kw, props in PROPERTIES.items():
        if any(kw in l for l in lines[max(0, line-5):line]):
            for p in props:
                completions.append({
                    'label': p,
                    'kind': 'property',
                    'detail': f'{kw} property'
                })

    # Top-level keyword suggestions
    if not prefix or prefix in KEYWORDS:
        for kw in KEYWORDS:
            completions.append({'label': kw, 'kind': 'keyword', 'detail': 'Flux keyword'})

    return completions


class FluxHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass  # silence request logs

    def do_OPTIONS(self):
        self.send_response(200)
        self._cors()
        self.end_headers()

    def do_POST(self):
        length = int(self.headers.get('Content-Length', 0))
        body = json.loads(self.rfile.read(length)) if length else {}

        if self.path == '/validate':
            result = validate_flux(body.get('source', ''))
            self._json(result)
        elif self.path == '/complete':
            result = get_completions(
                body.get('source', ''),
                body.get('line', 0),
                body.get('col', 0)
            )
            self._json(result)
        else:
            self.send_response(404)
            self.end_headers()

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def _json(self, data):
        payload = json.dumps(data).encode()
        self.send_response(200)
        self._cors()
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


if __name__ == '__main__':
    server = HTTPServer(('localhost', 7700), FluxHandler)
    print('Flux language server running on localhost:7700')
    server.serve_forever()
