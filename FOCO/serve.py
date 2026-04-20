#!/usr/bin/env python3
"""Servidor estático simples para o FOCO PWA."""
import http.server, os, sys

os.chdir(os.path.dirname(os.path.abspath(__file__)))

port = int(sys.argv[1]) if len(sys.argv) > 1 else 3456

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass  # silencia logs

with http.server.HTTPServer(('', port), Handler) as srv:
    print(f'FOCO rodando em http://localhost:{port}', flush=True)
    srv.serve_forever()
