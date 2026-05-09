import fs from 'fs';
import path from 'path';
import express from 'express';
import { fileURLToPath } from 'url';
import { runMigrations } from './db.js';
import projectRoutes from './projectRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5001;

// Path to the generated site directory
const GENERATED_SITE_DIR = path.join(__dirname, '..', 'generated_site');

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Enable CORS for development
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// Handle OPTIONS requests
app.options('*', (req, res) => {
  res.sendStatus(200);
});

// Ensure generated_site directory exists
function ensureGeneratedSiteDir() {
  if (!fs.existsSync(GENERATED_SITE_DIR)) {
    fs.mkdirSync(GENERATED_SITE_DIR, { recursive: true });
  }
}

// Clear existing content in generated_site directory
function clearGeneratedSite() {
  if (fs.existsSync(GENERATED_SITE_DIR)) {
    const files = fs.readdirSync(GENERATED_SITE_DIR);
    files.forEach((file) => {
      const filePath = path.join(GENERATED_SITE_DIR, file);
      const stat = fs.lstatSync(filePath);
      if (stat.isDirectory()) {
        fs.rmSync(filePath, { recursive: true, force: true });
      } else {
        fs.unlinkSync(filePath);
      }
    });
  }
}

// Inject navigation detection script into HTML files
function injectNavigationScript(htmlContent) {
  const navigationScript = `
<script>
(function() {
  // Notify parent window about current URL on load
  function notifyParentOfURL() {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({
          type: 'navigate',
          url: window.location.pathname
        }, '*');
      }
    } catch (e) {
      // Silently handle any errors
    }
  }

  // Notify immediately
  notifyParentOfURL();

  // Also notify when page loads
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', notifyParentOfURL);
  }

  // Intercept link clicks to notify parent of navigation
  document.addEventListener('click', function(e) {
    if (e.target.tagName === 'A' && e.target.href) {
      const url = new URL(e.target.href);
      // Only handle same-origin links
      if (url.origin === window.location.origin) {
        // Let the navigation happen naturally, then notify parent
        setTimeout(function() {
          notifyParentOfURL();
        }, 10);
      }
    }
  });

  // Also listen for popstate events (back/forward navigation)
  window.addEventListener('popstate', notifyParentOfURL);
})();
</script>`;

  // Inject the script before the closing </body> tag
  if (htmlContent.includes('</body>')) {
    return htmlContent.replace('</body>', navigationScript + '\n</body>');
  } else {
    // If no </body> tag, append to the end
    return htmlContent + navigationScript;
  }
}

// Write files to generated_site directory
function writeFilesToSite(files) {
  Object.entries(files).forEach(([filename, content]) => {
    const filePath = path.join(GENERATED_SITE_DIR, filename);
    const dir = path.dirname(filePath);

    // Ensure directory exists
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Inject navigation script into HTML files
    let finalContent = content;
    if (filename.endsWith('.html')) {
      finalContent = injectNavigationScript(content);
    }

    // Write file content
    fs.writeFileSync(filePath, finalContent, 'utf8');
  });
}

// API endpoint to generate site
app.post('/api/generate-site', (req, res) => {
  try {
    const { files } = req.body;

    if (!files || typeof files !== 'object') {
      return res.status(400).json({
        error: 'Invalid payload. Expected { files: { [filename]: content } }',
      });
    }

    // Ensure index.html is present
    if (!files['index.html']) {
      return res.status(400).json({
        error: 'index.html is required',
      });
    }

    console.log(`Generating site with ${Object.keys(files).length} files...`);

    // Clear existing site
    clearGeneratedSite();

    // Ensure directory exists
    ensureGeneratedSiteDir();

    // Write new files
    writeFilesToSite(files);

    console.log('Site generated successfully');
    console.log('Files written:', Object.keys(files));

    res.json({
      success: true,
      previewUrl: `http://localhost:${PORT}/`,
      filesGenerated: Object.keys(files).length,
    });
  } catch (error) {
    console.error('Error generating site:', error);
    res.status(500).json({
      error: 'Failed to generate site',
      details: error.message,
    });
  }
});

// Project CRUD API (SQLite + local filesystem)
app.use('/api/projects', projectRoutes);

// Serve static files from generated_site directory
app.use(express.static(GENERATED_SITE_DIR));

// Handle clean URLs - map routes like /about to about.html
app.get('*', (req, res) => {
  let requestedPath = req.path;

  // Handle clean URLs by mapping them to .html files
  if (requestedPath !== '/' && !requestedPath.includes('.')) {
    // Remove leading slash and add .html extension
    const htmlFile = `${requestedPath.replace('/', '')}.html`;
    const htmlPath = path.join(GENERATED_SITE_DIR, htmlFile);

    if (fs.existsSync(htmlPath)) {
      // Read the file and inject navigation script
      const htmlContent = fs.readFileSync(htmlPath, 'utf8');
      const modifiedContent = injectNavigationScript(htmlContent);
      res.setHeader('Content-Type', 'text/html');
      return res.send(modifiedContent);
    }
  }

  // Handle root path
  if (requestedPath === '/') {
    const indexPath = path.join(GENERATED_SITE_DIR, 'index.html');
    if (fs.existsSync(indexPath)) {
      // Read the file and inject navigation script
      const htmlContent = fs.readFileSync(indexPath, 'utf8');
      const modifiedContent = injectNavigationScript(htmlContent);
      res.setHeader('Content-Type', 'text/html');
      return res.send(modifiedContent);
    }
  }

  // For any other case, try to serve index.html for SPA-like behavior
  const indexPath = path.join(GENERATED_SITE_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    const htmlContent = fs.readFileSync(indexPath, 'utf8');
    const modifiedContent = injectNavigationScript(htmlContent);
    res.setHeader('Content-Type', 'text/html');
    res.send(modifiedContent);
  } else {
    res.status(404).send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Preview Not Available</title>
          <style>
            body { 
              font-family: Arial, sans-serif; 
              text-align: center; 
              padding: 50px; 
              background: #f5f5f5; 
            }
            .container { 
              max-width: 600px; 
              margin: 0 auto; 
              background: white; 
              padding: 40px; 
              border-radius: 8px; 
              box-shadow: 0 2px 10px rgba(0,0,0,0.1); 
            }
            h1 { color: #333; }
            p { color: #666; margin: 20px 0; }
            .code { 
              background: #f8f8f8; 
              padding: 20px; 
              border-radius: 4px; 
              font-family: monospace; 
              text-align: left; 
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>Preview Not Available</h1>
            <p>No site has been generated yet. Please generate your site first using the Onyx interface.</p>
            <p>To generate a site, send a POST request to:</p>
            <div class="code">POST http://localhost:${PORT}/api/generate-site</div>
          </div>
        </body>
      </html>
    `);
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Preview server running on http://localhost:${PORT}`);
  console.log(`Generated site directory: ${GENERATED_SITE_DIR}`);
  console.log(`API endpoint: http://localhost:${PORT}/api/generate-site`);

  // Ensure directory exists on startup
  ensureGeneratedSiteDir();

  // Apply DB migrations on boot
  runMigrations();
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down preview server...');
  process.exit(0);
});

export default app;
