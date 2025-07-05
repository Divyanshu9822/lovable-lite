import { useCallback } from 'react';
import { useAppStore } from '../store';
import { createSiteZipStructure } from '../services/core/siteCompositionService';
import { buildSiteZip } from '../utils/buildZip';
import { EnhancedPerformanceTracker } from '../components/common/PerformanceTracker';

export const useEditorToolbar = () => {
  const { siteMap, siteFiles } = useAppStore();

  const handleDownloadFiles = useCallback(async () => {
    try {
      await EnhancedPerformanceTracker.measureAsync('site-download', async () => {
        if (siteFiles && siteMap) {
          // Create ZIP structure for the entire site
          const zipFiles = createSiteZipStructure(siteFiles);

          // Create ZIP blob
          const zipBlob = await buildSiteZip(zipFiles);

          const url = URL.createObjectURL(zipBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${siteMap.siteName?.toLowerCase().replace(/\s+/g, '-') || 'onyx-website'}.zip`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      });
    } catch (error) {
      console.error('Error creating site zip file:', error);
    }
  }, [siteFiles, siteMap]);

  const handlePopOutPreview = useCallback(() => {
    if (siteFiles && siteMap) {
      // For sites, open the home page with complete styling
      const homePage = Object.values(siteFiles.pages)[0];
      if (homePage) {
        EnhancedPerformanceTracker.measureSync('site-preview-popout', () => {
          // Collect all CSS from all pages for complete styling
          const allPageStyles = Object.values(siteFiles.pages)
            .map((page) => page.css)
            .join('\n\n');

          // Collect all JS from all pages for complete functionality
          const allPageScripts = Object.values(siteFiles.pages)
            .map((page) => page.js)
            .join('\n\n');

          const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${siteMap.siteName || 'Generated Website'}</title>
    <style>
        /* Global Styles */
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
        }

        /* Site-wide styles */
        ${siteFiles.globalStyles || ''}

        /* All page styles for complete styling */
        ${allPageStyles}
    </style>
</head>
<body>
    ${homePage.html}
    <script>
        // Handle navigation for pop-out preview
        document.addEventListener('click', function(e) {
            if (e.target.tagName === 'A' && e.target.href) {
                const url = new URL(e.target.href);
                // For external links, open in new tab
                if (url.origin !== window.location.origin) {
                    e.preventDefault();
                    window.open(e.target.href, '_blank');
                }
                // For internal links, allow normal navigation (will show 404 but that's expected for pop-out)
            }
        });

        // Global scripts
        ${siteFiles.globalScripts || ''}

        // All page scripts for complete functionality
        ${allPageScripts}
    </script>
</body>
</html>`;

          const newWindow = window.open(
            '',
            '_blank',
            'width=1200,height=800,scrollbars=yes,resizable=yes'
          );
          if (newWindow) {
            newWindow.document.open();
            newWindow.document.write(htmlContent);
            newWindow.document.close();
            newWindow.document.title = siteMap.siteName || 'Generated Website';
          }
        });
      }
    }
  }, [siteFiles, siteMap]);

  return {
    handleDownloadFiles,
    handlePopOutPreview,
  };
};
