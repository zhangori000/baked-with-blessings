import React from 'react'

import {
  menuSceneTones,
  persistentMenuSceneStorageKey,
  pickedMenuScene,
  pickedMenuSceneStorageKey,
} from './menuHeroScenery'
import { defaultMenuScene, menuSceneLoadingTokens } from './menuSceneLoadingTokens'

// Runs before the page is drawn, so the first thing a visitor sees is already their scenery:
// the one they picked, or the default. It asks `pickedMenuScene` about each scenery ahead of
// time, so the browser follows the same rule as the server and the hook.
export const InitMenuScene: React.FC = () => {
  const pickedOrNot = (picked: boolean) =>
    Object.fromEntries(
      menuSceneTones.map((scene) => [scene, Boolean(pickedMenuScene(scene, picked))]),
    )

  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `
  (function () {
    var storageKey = '${persistentMenuSceneStorageKey}';
    var pickedKey = '${pickedMenuSceneStorageKey}';
    var defaultScene = '${defaultMenuScene}';
    var sceneTokens = ${JSON.stringify(menuSceneLoadingTokens)};
    var honoured = { marked: ${JSON.stringify(pickedOrNot(true))}, unmarked: ${JSON.stringify(pickedOrNot(false))} };

    // The scenery the visitor picked, or null when they get the default.
    function pickedScene(scene, mark) {
      return scene && sceneTokens[scene] && honoured[mark === '1' ? 'marked' : 'unmarked'][scene] === true
        ? scene
        : null;
    }

    function readCookie(name) {
      var pairs = document.cookie ? document.cookie.split(';') : [];

      for (var i = 0; i < pairs.length; i += 1) {
        var pair = pairs[i].trim();
        var separatorIndex = pair.indexOf('=');

        if (separatorIndex === -1) {
          continue;
        }

        if (pair.slice(0, separatorIndex) === name) {
          return decodeURIComponent(pair.slice(separatorIndex + 1));
        }
      }

      return null;
    }

    function writeCookie(name, value) {
      document.cookie = name + '=' + encodeURIComponent(value) + '; Max-Age=' + (value ? 31536000 : 0) + '; Path=/; SameSite=Lax';
    }

    function readStorage(name) {
      try {
        return window.localStorage.getItem(name);
      } catch (error) {
        return null;
      }
    }

    function writeStorage(name, value) {
      try {
        if (value) {
          window.localStorage.setItem(name, value);
        } else {
          window.localStorage.removeItem(name);
        }
      } catch (error) {}
    }

    function applyScene(scene) {
      var tokens = sceneTokens[scene] || sceneTokens[defaultScene];
      var root = document.documentElement;

      root.setAttribute('data-menu-scene', scene);
      root.style.setProperty('--route-loading-background', tokens.background);
      root.style.setProperty('--route-loading-sky', tokens.sky);
      root.style.setProperty('--route-loading-sky-mobile', tokens.skyMobile);
      root.style.setProperty('--route-loading-meadow', tokens.meadow);
      root.style.setProperty('--route-loading-overlay', tokens.overlay);
      root.style.setProperty('--route-loading-banner-bg', tokens.bannerBackground);
      root.style.setProperty('--route-loading-banner-color', tokens.bannerColor);

      preloadImage(window.matchMedia('(max-width: 767px)').matches ? tokens.skyMobile : tokens.sky);
      preloadImage(tokens.meadow);
    }

    function getUrlFromCssValue(cssValue) {
      var match = /^url\\(["']?(.*?)["']?\\)$/.exec(cssValue || '');
      return match ? match[1] : null;
    }

    function preloadImage(cssValue) {
      var href = getUrlFromCssValue(cssValue);

      if (!href || document.querySelector('link[data-menu-scene-preload="' + href + '"]')) {
        return;
      }

      var link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = href;
      link.setAttribute('data-menu-scene-preload', href);
      document.head.appendChild(link);
    }

    var picked =
      pickedScene(readStorage(storageKey), readStorage(pickedKey)) ||
      pickedScene(readCookie(storageKey), readCookie(pickedKey));

    // Only a picked scenery is kept. Anything else saved here is cleared, so the server
    // stops drawing a scenery the visitor never asked for.
    writeStorage(storageKey, picked);
    writeStorage(pickedKey, picked ? '1' : null);
    writeCookie(storageKey, picked || '');
    writeCookie(pickedKey, picked ? '1' : '');
    applyScene(picked || defaultScene);
  })();
  `,
      }}
      id="menu-scene-script"
    />
  )
}
