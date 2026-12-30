// Web-only global polish styles — preserves FORAY's dark obsidian design language.
// No-op on iOS and Android.

import { Platform } from 'react-native';

const STYLE_ELEMENT_ID = 'foray-web-polish-styles';

export function injectWebStyles(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return;
  }

  // Update document metadata
  document.title = 'FORAY — Turn your hobbies into real connections';

  const ensureMeta = (name: string, content: string) => {
    let tag = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
    if (!tag) {
      tag = document.createElement('meta');
      tag.name = name;
      document.head.appendChild(tag);
    }
    tag.content = content;
  };

  ensureMeta('theme-color', '#08090C');
  ensureMeta('description', 'Meet people, join local activities, explore communities, and track your hobbies with FORAY.');

  if (document.getElementById(STYLE_ELEMENT_ID)) {
    return;
  }

  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = `
    :root {
      color-scheme: dark;
    }

    html, body, #root {
      margin: 0;
      padding: 0;
      min-height: 100dvh;
      width: 100%;
      background-color: #050608;
      overflow-x: hidden;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      overscroll-behavior-y: none;
    }

    /* Subtle dark scrollbars matching FORAY obsidian surfaces */
    * {
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.14) transparent;
    }

    *::-webkit-scrollbar {
      width: 8px;
      height: 8px;
    }

    *::-webkit-scrollbar-track {
      background: transparent;
    }

    *::-webkit-scrollbar-thumb {
      background-color: rgba(255, 255, 255, 0.14);
      border-radius: 999px;
      border: 2px solid transparent;
      background-clip: content-box;
    }

    *::-webkit-scrollbar-thumb:hover {
      background-color: rgba(255, 255, 255, 0.24);
    }

    /* Crisp pointer feedback & subtle hover polish on web */
    [role="button"],
    [role="tab"],
    [role="link"],
    button,
    a {
      cursor: pointer;
      transition: opacity 150ms ease, transform 150ms ease, border-color 150ms ease, background-color 150ms ease;
    }

    [role="button"]:hover,
    [role="tab"]:hover,
    [role="link"]:hover {
      opacity: 0.92;
    }

    [role="button"]:active,
    [role="tab"]:active {
      transform: scale(0.985);
    }

    [role="button"][aria-disabled="true"] {
      cursor: not-allowed;
      opacity: 0.55;
    }

    /* Accessible keyboard focus rings */
    [role="button"]:focus-visible,
    [role="tab"]:focus-visible,
    [role="link"]:focus-visible,
    input:focus-visible,
    textarea:focus-visible,
    button:focus-visible,
    a:focus-visible {
      outline: 2px solid rgba(245, 240, 232, 0.45);
      outline-offset: 2px;
    }

    input, textarea {
      caret-color: #FFFFFF;
    }
  `;

  document.head.appendChild(style);
}
