import { SiteMap, SharedComponent } from '../../../types';
import { createContentGenerator } from '../../llm/geminiClient';
import { runWithRetries } from '../../../utils/retryWithLimit';
import { validateSiteMap } from '../../infrastructure/validation';
import { isApiKeyError } from '../../infrastructure/errors';
import { formatCode } from '../../../utils/codeFormatter';
import {
  SHARED_NAVBAR_SYSTEM_PROMPT,
  SHARED_FOOTER_SYSTEM_PROMPT,
  getSharedNavbarPrompt,
  getSharedFooterPrompt,
} from '../../../prompts/sharedComponentPrompts';

/**
 * Generates a shared navbar component for the site
 */
export async function generateSharedNavbar(siteMap: SiteMap): Promise<SharedComponent> {
  validateSiteMap(siteMap);

  return runWithRetries(
    async () => {
      const generateContent = createContentGenerator(SHARED_NAVBAR_SYSTEM_PROMPT);

      const contextPrompt = getSharedNavbarPrompt(siteMap);
      const responseText = await generateContent(contextPrompt);

      const parsedResponse = JSON.parse(responseText);

      if (!parsedResponse.html) {
        throw new Error('Invalid navbar response format: missing HTML');
      }

      const formattedHtml = await formatCode(parsedResponse.html, 'html');
      const formattedCss = parsedResponse.css ? await formatCode(parsedResponse.css, 'css') : '';
      const formattedJs = parsedResponse.js ? await formatCode(parsedResponse.js, 'js') : '';

      const navbarId = `shared-navbar-${Date.now()}`;

      return {
        id: navbarId,
        name: 'Site Navigation',
        type: 'navbar',
        html: formattedHtml,
        css: formattedCss,
        js: formattedJs,
        isGenerated: true,
        isGenerating: false,
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error generating shared navbar (attempt ${attempt}/${maxAttempts}):`, error);
      },
      errorFilter: (error) => {
        return !isApiKeyError(error);
      },
      onFailure: (error, attempts) => {
        console.error(`Failed to generate shared navbar after ${attempts} attempts:`, error);

        return {
          id: `shared-navbar-${Date.now()}`,
          name: 'Site Navigation',
          type: 'navbar' as const,
          html: `<nav class="navbar-container" data-component-id="shared-navbar">
                  <div class="navbar-content">
                    <div class="navbar-brand">
                      <h1>${siteMap.siteName}</h1>
                    </div>
                    <div class="navbar-links">
                      ${siteMap.pages
                        .map(
                          (page) =>
                            `<a href="${page.url}" class="navbar-link">${page.pageType.charAt(0).toUpperCase() + page.pageType.slice(1)}</a>`
                        )
                        .join('\n                      ')}
                    </div>
                  </div>
                </nav>`,
          css: `.navbar-container {
                  background: #fff;
                  border-bottom: 1px solid #e5e7eb;
                  padding: 1rem 0;
                }
                .navbar-content {
                  max-width: 1200px;
                  margin: 0 auto;
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                  padding: 0 1rem;
                }
                .navbar-brand h1 {
                  margin: 0;
                  font-size: 1.5rem;
                  color: #1f2937;
                }
                .navbar-links {
                  display: flex;
                  gap: 2rem;
                }
                .navbar-link {
                  text-decoration: none;
                  color: #4b5563;
                  font-weight: 500;
                  transition: color 0.2s;
                }
                .navbar-link:hover {
                  color: #1f2937;
                }`,
          js: '',
          isGenerated: true,
          isGenerating: false,
        };
      },
    }
  );
}

/**
 * Generates a shared footer component for the site
 */
export async function generateSharedFooter(siteMap: SiteMap): Promise<SharedComponent> {
  validateSiteMap(siteMap);

  return runWithRetries(
    async () => {
      const generateContent = createContentGenerator(SHARED_FOOTER_SYSTEM_PROMPT);

      const contextPrompt = getSharedFooterPrompt(siteMap);
      const responseText = await generateContent(contextPrompt);

      const parsedResponse = JSON.parse(responseText);

      if (!parsedResponse.html) {
        throw new Error('Invalid footer response format: missing HTML');
      }

      const formattedHtml = await formatCode(parsedResponse.html, 'html');
      const formattedCss = parsedResponse.css ? await formatCode(parsedResponse.css, 'css') : '';
      const formattedJs = parsedResponse.js ? await formatCode(parsedResponse.js, 'js') : '';

      const footerId = `shared-footer-${Date.now()}`;

      return {
        id: footerId,
        name: 'Site Footer',
        type: 'footer',
        html: formattedHtml,
        css: formattedCss,
        js: formattedJs,
        isGenerated: true,
        isGenerating: false,
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error generating shared footer (attempt ${attempt}/${maxAttempts}):`, error);
      },
      errorFilter: (error) => {
        return !isApiKeyError(error);
      },
      onFailure: (error, attempts) => {
        console.error(`Failed to generate shared footer after ${attempts} attempts:`, error);

        const currentYear = new Date().getFullYear();
        return {
          id: `shared-footer-${Date.now()}`,
          name: 'Site Footer',
          type: 'footer' as const,
          html: `<footer class="footer-container" data-component-id="shared-footer">
                  <div class="footer-content">
                    <div class="footer-info">
                      <h3>${siteMap.siteName}</h3>
                      <p>${siteMap.siteDescription}</p>
                    </div>
                    <div class="footer-links">
                      ${siteMap.pages
                        .map(
                          (page) => `<a href="${page.url}" class="footer-link">${page.title}</a>`
                        )
                        .join('\n                      ')}
                    </div>
                    <div class="footer-copyright">
                      <p>&copy; ${currentYear} ${siteMap.siteName}. All rights reserved.</p>
                    </div>
                  </div>
                </footer>`,
          css: `.footer-container {
                  background: #1f2937;
                  color: #fff;
                  padding: 3rem 0 1rem;
                  margin-top: 4rem;
                }
                .footer-content {
                  max-width: 1200px;
                  margin: 0 auto;
                  padding: 0 1rem;
                }
                .footer-info h3 {
                  margin: 0 0 1rem 0;
                  font-size: 1.5rem;
                }
                .footer-info p {
                  margin: 0 0 2rem 0;
                  color: #d1d5db;
                }
                .footer-links {
                  display: flex;
                  gap: 2rem;
                  margin-bottom: 2rem;
                  flex-wrap: wrap;
                }
                .footer-link {
                  color: #d1d5db;
                  text-decoration: none;
                  transition: color 0.2s;
                }
                .footer-link:hover {
                  color: #fff;
                }
                .footer-copyright {
                  border-top: 1px solid #374151;
                  padding-top: 1rem;
                }
                .footer-copyright p {
                  margin: 0;
                  color: #9ca3af;
                  font-size: 0.875rem;
                }`,
          js: '',
          isGenerated: true,
          isGenerating: false,
        };
      },
    }
  );
}
