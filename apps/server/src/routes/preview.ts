import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { env } from '../env.ts';

const NAVIGATION_SCRIPT = `
<script>
(function() {
  function notifyParentOfURL() {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({
          type: 'navigate',
          url: window.location.pathname
        }, '*');
      }
    } catch (e) {}
  }
  notifyParentOfURL();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', notifyParentOfURL);
  }
  document.addEventListener('click', function(e) {
    if (e.target.tagName === 'A' && e.target.href) {
      const url = new URL(e.target.href);
      if (url.origin === window.location.origin) {
        setTimeout(notifyParentOfURL, 10);
      }
    }
  });
  window.addEventListener('popstate', notifyParentOfURL);
})();
</script>`;

function injectNavigationScript(html: string): string {
  if (html.includes('</body>')) {
    return html.replace('</body>', NAVIGATION_SCRIPT + '\n</body>');
  }
  return html + NAVIGATION_SCRIPT;
}

function ensureGeneratedSiteDir(): void {
  if (!fs.existsSync(env.GENERATED_SITE_DIR)) {
    fs.mkdirSync(env.GENERATED_SITE_DIR, { recursive: true });
  }
}

function clearGeneratedSite(): void {
  if (!fs.existsSync(env.GENERATED_SITE_DIR)) return;
  for (const entry of fs.readdirSync(env.GENERATED_SITE_DIR)) {
    const filePath = path.join(env.GENERATED_SITE_DIR, entry);
    const stat = fs.lstatSync(filePath);
    if (stat.isDirectory()) {
      fs.rmSync(filePath, { recursive: true, force: true });
    } else {
      fs.unlinkSync(filePath);
    }
  }
}

function writeFilesToSite(files: Record<string, string>): void {
  for (const [filename, content] of Object.entries(files)) {
    const filePath = path.join(env.GENERATED_SITE_DIR, filename);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const finalContent = filename.endsWith('.html') ? injectNavigationScript(content) : content;
    fs.writeFileSync(filePath, finalContent, 'utf8');
  }
}

const NOT_AVAILABLE_HTML = `<!DOCTYPE html>
<html><head><title>Preview Not Available</title>
<style>
  body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
  .container { max-width: 600px; margin: 0 auto; background: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
  h1 { color: #333; }
  p { color: #666; margin: 20px 0; }
  .code { background: #f8f8f8; padding: 20px; border-radius: 4px; font-family: monospace; text-align: left; }
</style></head>
<body><div class="container">
  <h1>Preview Not Available</h1>
  <p>No site has been generated yet. Generate one through the Onyx interface first.</p>
  <p>Or POST a payload to:</p>
  <div class="code">POST http://localhost:${env.PORT}/api/generate-site</div>
</div></body></html>`;

export const apiRouter = express.Router();
apiRouter.post('/generate-site', (req, res) => {
  try {
    const { files } = (req.body ?? {}) as { files?: Record<string, string> };
    if (!files || typeof files !== 'object') {
      return res.status(400).json({
        error: 'Invalid payload. Expected { files: { [filename]: content } }',
      });
    }
    if (!files['index.html']) {
      return res.status(400).json({ error: 'index.html is required' });
    }

    console.log(`Generating site with ${Object.keys(files).length} files...`);
    clearGeneratedSite();
    ensureGeneratedSiteDir();
    writeFilesToSite(files);
    console.log('Site generated successfully');
    console.log('Files written:', Object.keys(files));

    res.json({
      success: true,
      previewUrl: `http://localhost:${env.PORT}/`,
      filesGenerated: Object.keys(files).length,
    });
  } catch (err) {
    console.error('Error generating site:', err);
    res.status(500).json({
      error: 'Failed to generate site',
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

export const staticRouter = express.Router();
staticRouter.use(express.static(env.GENERATED_SITE_DIR));
staticRouter.get('*', (req, res) => {
  const requestedPath = req.path;

  // Map clean URLs to .html files (e.g. /about → about.html).
  if (requestedPath !== '/' && !requestedPath.includes('.')) {
    const htmlFile = `${requestedPath.replace('/', '')}.html`;
    const htmlPath = path.join(env.GENERATED_SITE_DIR, htmlFile);
    if (fs.existsSync(htmlPath)) {
      const html = fs.readFileSync(htmlPath, 'utf8');
      res.setHeader('Content-Type', 'text/html');
      return res.send(injectNavigationScript(html));
    }
  }

  const indexPath = path.join(env.GENERATED_SITE_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    const html = fs.readFileSync(indexPath, 'utf8');
    res.setHeader('Content-Type', 'text/html');
    return res.send(injectNavigationScript(html));
  }
  res.status(404).send(NOT_AVAILABLE_HTML);
});

export function bootPreview(): void {
  ensureGeneratedSiteDir();
}
