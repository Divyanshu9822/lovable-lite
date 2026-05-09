import { useCallback } from 'react';
import { useAppStore } from '@/store';
import { createSiteZipStructure } from '@/services/core/composition';
import { buildSiteZip } from '@/utils/buildZip';

export const useEditorToolbar = () => {
  const { siteMap, siteFiles } = useAppStore();

  const handleDownloadFiles = useCallback(async () => {
    if (!siteFiles || !siteMap) return;
    try {
      const zipFiles = createSiteZipStructure(siteFiles, siteMap);
      const zipBlob = await buildSiteZip(zipFiles);

      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${siteMap.siteName?.toLowerCase().replace(/\s+/g, '-') || 'onyx-website'}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error creating site zip file:', error);
    }
  }, [siteFiles, siteMap]);

  const handlePopOutPreview = useCallback(() => {
    if (!siteFiles || !siteMap) return;
    const homePage = Object.values(siteFiles.pages)[0];
    if (!homePage) return;

    const allPageStyles = Object.values(siteFiles.pages)
      .map((page) => page.css)
      .join('\n\n');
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
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
        }
        ${siteFiles.globalStyles || ''}
        ${allPageStyles}
    </style>
</head>
<body>
    ${homePage.html}
    <script>
        document.addEventListener('click', function(e) {
            if (e.target.tagName === 'A' && e.target.href) {
                const url = new URL(e.target.href);
                if (url.origin !== window.location.origin) {
                    e.preventDefault();
                    window.open(e.target.href, '_blank');
                }
            }
        });
        ${siteFiles.globalScripts || ''}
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
  }, [siteFiles, siteMap]);

  return { handleDownloadFiles, handlePopOutPreview };
};
