import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

interface IframeNavigationArgs {
  initialUrl: string;
  validUrls: string[];
  iframeRef: RefObject<HTMLIFrameElement>;
  iframeSrc: string;
}

/**
 * Manages the URL bar state for the embedded preview iframe:
 *  - tracks user input and the active URL separately so external syncs don't
 *    fight a half-typed value;
 *  - mirrors postMessage navigations from the iframe (the server injects a
 *    listener) into the URL bar without re-driving the iframe;
 *  - reloads the iframe when the URL changes from manual input.
 */
export function useIframeNavigation({
  initialUrl,
  validUrls,
  iframeRef,
  iframeSrc,
}: IframeNavigationArgs) {
  const [currentUrl, setCurrentUrl] = useState(initialUrl);
  const [inputValue, setInputValue] = useState(initialUrl);
  const lastManualUrlRef = useRef(initialUrl);

  // Listen for navigation events the server-injected script posts back.
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'navigate' && typeof event.data.url === 'string') {
        setInputValue(event.data.url);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Reload the iframe when manual navigation lands on a new URL.
  useEffect(() => {
    if (iframeRef.current && currentUrl === lastManualUrlRef.current) {
      iframeRef.current.src = iframeSrc;
    }
  }, [iframeSrc, currentUrl, iframeRef]);

  // Keep the URL bar in sync after a programmatic URL change.
  useEffect(() => {
    setInputValue(currentUrl);
  }, [currentUrl]);

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  }, []);

  const onInputSubmit = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== 'Enter') return;
      const inputUrl = e.currentTarget.value;
      if (validUrls.includes(inputUrl)) {
        lastManualUrlRef.current = inputUrl;
        setCurrentUrl(inputUrl);
        setInputValue(inputUrl);
      } else {
        setInputValue(currentUrl);
      }
    },
    [currentUrl, validUrls]
  );

  return {
    currentUrl,
    inputValue,
    onInputChange,
    onInputSubmit,
  };
}
