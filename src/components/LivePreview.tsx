import React, { useRef, useEffect } from 'react';
import { EditorFile } from '../types';
import { prepareFilesForPreview } from '../utils/previewUtils';

interface LivePreviewProps {
  files: EditorFile[];
  isFullscreen?: boolean;
}

export function LivePreview({ files, isFullscreen = false }: LivePreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (iframeRef.current) {
      const iframe = iframeRef.current;
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      
      if (doc) {
        const htmlFile = files.find(f => f.name === 'index.html');
        const cssFile = files.find(f => f.name === 'style.css');
        const jsFile = files.find(f => f.name === 'script.js');

        if (htmlFile) {
          // Prepare files for preview (remove placeholders)
          const cleanFiles = prepareFilesForPreview({
            html: htmlFile.content,
            css: cssFile?.content || '',
            js: jsFile?.content || ''
          });
          
          // Start with the cleaned HTML content
          let htmlContent = cleanFiles.html;
          
          // Remove any existing external CSS/JS references
          htmlContent = htmlContent.replace(/<link[^>]*rel=["']stylesheet["'][^>]*>/gi, '');
          htmlContent = htmlContent.replace(/<link[^>]*href=["']style\.css["'][^>]*>/gi, '');
          htmlContent = htmlContent.replace(/<script[^>]*src=["']script\.js["'][^>]*><\/script>/gi, '');
          
          // Inject CSS directly into the head
          if (cleanFiles.css && cleanFiles.css.trim()) {
            const cssTag = `<style>${cleanFiles.css}</style>`;
            if (htmlContent.includes('</head>')) {
              htmlContent = htmlContent.replace('</head>', `  ${cssTag}\n</head>`);
            } else if (htmlContent.includes('<head>')) {
              htmlContent = htmlContent.replace('<head>', `<head>\n  ${cssTag}`);
            } else {
              // If no head tag, add one
              htmlContent = htmlContent.replace('<html>', `<html>\n<head>\n  ${cssTag}\n</head>`);
            }
          }
          
          // Inject JavaScript directly before closing body tag
          if (cleanFiles.js && cleanFiles.js.trim()) {
            const jsTag = `<script>${cleanFiles.js}</script>`;
            if (htmlContent.includes('</body>')) {
              htmlContent = htmlContent.replace('</body>', `  ${jsTag}\n</body>`);
            } else {
              // If no body tag, add the script at the end
              htmlContent = htmlContent + `\n${jsTag}`;
            }
          }

          // Write the complete HTML to the iframe
          doc.open();
          doc.write(htmlContent);
          doc.close();
        }
      }
    }
  }, [files]);

  return (
    <div className={`h-full bg-onyx-surface overflow-hidden`}>
      <iframe
        ref={iframeRef}
        className={`w-full border-0 ${
          isFullscreen ? 'h-full' : 'h-[calc(100%-2.5rem)]'
        }`}
        title="Live Preview"
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  );
}