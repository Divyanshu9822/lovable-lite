import JSZip from 'jszip';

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
