"""用無介面的 Chrome 執行 tests/*.html，等每一頁回報最終結果後判定是否全部通過。

  python scripts/run_browser_tests.py

找不到 Chrome 時，用環境變數 CHROME 指定執行檔路徑。
"""
import os
import queue
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TIMEOUT = float(os.environ.get('TEST_TIMEOUT', 120))  # 每一頁最多等幾秒
WINDOWS_CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'

# 附加在測試頁後面：#out 出現「N / N 通過」就把內容送回來
REPORTER = '''
<script>
  (function report() {
    const text = document.getElementById('out').textContent;
    if (/\\d+ \\/ \\d+ 通過$/.test(text)) fetch('/result', { method: 'POST', body: text });
    else setTimeout(report, 100);
  })();
</script>
'''


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=ROOT)

    def do_GET(self):
        if not re.fullmatch(r'/tests/[\w-]+\.html', self.path):
            return super().do_GET()
        body = (ROOT / self.path[1:]).read_bytes() + REPORTER.encode()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        text = self.rfile.read(int(self.headers['Content-Length'])).decode()
        self.send_response(204)
        self.end_headers()
        self.server.results.put(text)

    def log_message(self, *args):
        pass


def run(chrome, page):
    """回傳測試頁的最終文字；逾時則回傳 None。"""
    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, \
            tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        server.results = queue.Queue()
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = subprocess.Popen(
            [chrome, '--headless', '--no-first-run', f'--user-data-dir={profile}',
             f'http://127.0.0.1:{server.server_port}/tests/{page.name}'],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            return server.results.get(timeout=TIMEOUT)
        except queue.Empty:
            return None
        finally:
            browser.terminate()
            browser.wait()
            server.shutdown()


def main():
    chrome = os.environ.get('CHROME') or shutil.which('google-chrome') or WINDOWS_CHROME
    failed = []
    for page in sorted((ROOT / 'tests').glob('*.html')):
        text = run(chrome, page)
        print(f'== {page.name}\n{text or f"失敗  {TIMEOUT:g} 秒內沒有跑完"}\n', flush=True)
        if not text or not re.search(r'^(\d+) / \1 通過$', text, re.MULTILINE):
            failed.append(page.name)
    if failed:
        sys.exit(f'未全部通過：{", ".join(failed)}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    main()
