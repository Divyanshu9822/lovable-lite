import React, { useRef, useEffect, memo, useMemo } from 'react';
import { EditorFile } from '../types';
import { prepareFilesForPreview } from '../utils/previewUtils';
import { debounce } from '../utils/performance';

interface LivePreviewProps {
  files: EditorFile[];
}

export const LivePreview = memo(function LivePreview({ files }: LivePreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Memoize file processing to avoid unnecessary recalculations
  const processedContent = useMemo(() => {
    const htmlFile = files.find(f => f.name === 'index.html');
    const cssFile = files.find(f => f.name === 'style.css');
    const jsFile = files.find(f => f.name === 'script.js');

    if (!htmlFile) return null;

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

    return htmlContent;
  }, [files]);

  // Debounced update function to prevent excessive iframe updates
  const debouncedUpdate = useMemo(
    () => debounce((content: unknown) => {
      if (typeof content === 'string' && iframeRef.current) {
        const iframe = iframeRef.current;
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        
        if (doc) {
          doc.open();
          doc.write(content);
          doc.close();
        }
      }
    }, 150),
    []
  );

  useEffect(() => {
    if (processedContent) {
      debouncedUpdate(processedContent);
    }
  }, [processedContent, debouncedUpdate]);

  return (
    <div className={`h-full bg-onyx-surface overflow-hidden`}>
      <iframe
        ref={iframeRef}
        className="w-full h-full border-0"
        title="Live Preview"
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  );
});
