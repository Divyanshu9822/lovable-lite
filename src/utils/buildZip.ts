import JSZip from 'jszip';

// Simple project files interface for ZIP building (different from types/index.ts ProjectFiles)
export interface SimpleProjectFiles {
  html: string;
  css: string;
  js: string;
}

/**
 * Creates a ZIP file from project files (HTML, CSS, JS).
 * Processes HTML to ensure proper external file references and creates a downloadable ZIP.
 * @param project - Object containing html, css, and js content
 * @returns Promise resolving to ZIP file blob ready for download or upload
 */
export async function buildZip(project: SimpleProjectFiles): Promise<Blob> {
  const zip = new JSZip();

  let htmlContent = project.html;

  // Remove existing stylesheet and script references
  htmlContent = htmlContent.replace(/<link[^>]*rel=["']stylesheet["'][^>]*>/gi, '');
  htmlContent = htmlContent.replace(/<link[^>]*href=["']style\.css["'][^>]*>/gi, '');
  htmlContent = htmlContent.replace(/<script[^>]*src=["']script\.js["'][^>]*><\/script>/gi, '');

  // Add CSS link if CSS content exists
  if (project.css && project.css.trim()) {
    const cssLink = '<link rel="stylesheet" href="style.css">';
    if (htmlContent.includes('</head>')) {
      htmlContent = htmlContent.replace('</head>', `  ${cssLink}\n</head>`);
    } else if (htmlContent.includes('<head>')) {
      htmlContent = htmlContent.replace('<head>', `<head>\n  ${cssLink}`);
    } else {
      htmlContent = htmlContent.replace('<html>', `<html>\n<head>\n  ${cssLink}\n</head>`);
    }
  }

  // Add JS script if JS content exists
  if (project.js && project.js.trim()) {
    const jsScript = '<script src="script.js"></script>';
    if (htmlContent.includes('</body>')) {
      htmlContent = htmlContent.replace('</body>', `  ${jsScript}\n</body>`);
    } else {
      htmlContent = htmlContent + `\n${jsScript}`;
    }
  }

  // Add files to ZIP
  zip.file('index.html', htmlContent);
  zip.file('style.css', project.css);
  zip.file('script.js', project.js);

  return await zip.generateAsync({ type: 'blob' });
}

/**
 * Creates a ZIP file from site files (multiple HTML pages, CSS, JS).
 * @param siteFiles - Object containing all site files by name
 * @returns Promise resolving to ZIP file blob ready for download or upload
 */
export async function buildSiteZip(siteFiles: { [fileName: string]: string }): Promise<Blob> {
  const zip = new JSZip();

  // Add all files to the ZIP
  Object.entries(siteFiles).forEach(([fileName, content]) => {
    zip.file(fileName, content);
  });

  return await zip.generateAsync({ type: 'blob' });
}
