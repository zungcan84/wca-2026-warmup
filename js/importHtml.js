/**
 * importHtml.js — Reusable HTML Module Loader with Dynamic Folder Assets, Content Manifest & Conditional Visibility
 *
 * Dynamically fetches HTML fragment modules and injects their content with:
 *  - Template item multiplication (`data-item-count="n"`)
 *  - Automated random thumbnail resolution from asset directories (`data-dynamic-thumbnail`)
 *  - Automated random text content binding from manifest.json (`data-dynamic-content`)
 *  - Conditional element visibility (`data-[value]="hidden"` on placeholder removes matching `[data-[value]]` in module)
 *
 * Conditional Visibility:
 *  - If placeholder has `data-brandcontent="hidden"`, removes `[data-brandcontent]` elements from module.
 *  - If placeholder has `data-category="hidden"`, removes `[data-category]` elements from module.
 *  - Operates dynamically for any `data-[name]="hidden"` attribute.
 *
 * Precedence Rule (Thumbnails):
 *  - Priority 1: Placeholder `data-dynamic-thumbnail` on `<div data-html-module="..." data-dynamic-thumbnail="<folder>">` (Highest override)
 *  - Priority 2: Element `data-dynamic-thumbnail` directly on `<img data-dynamic-thumbnail="<folder>">`
 *  - Priority 3: Default asset base directory (`assets/images`)
 *
 * Dynamic Content Binding:
 *  - Elements with `data-dynamic-content="<category>"` (e.g. "news-title", "news-sapo")
 *    are populated with randomized items from `assets/html-modules/manifest.json`.
 *
 * Features:
 *  - Zero hardcoded image lists: dynamically discovers images from target folder
 *  - High-performance DOM insertion via DocumentFragment (zero layout thrashing)
 *  - In-memory Promise caching for modules, folder listings, and content manifests
 *  - Non-repeating Fisher-Yates shuffle streams per instance
 *  - Idempotent: strips dynamic attributes upon resolution to prevent re-processing
 *  - Dispatches `htmlModulesLoaded` event for downstream lifecycle initializers
 */

// ── Configuration Constants ──
const MODULE_ATTR = 'data-html-module';
const ITEM_COUNT_ATTR = 'data-item-count';
const THUMBNAIL_ATTR = 'data-dynamic-thumbnail';
const CONTENT_ATTR = 'data-dynamic-content';
const CONTENT_MANIFEST_ATTR = 'data-content-manifest';
const DEFAULT_ASSET_BASE = 'assets/images';
const DEFAULT_CONTENT_MANIFEST_PATH = 'assets/html-modules/manifest.json';
const SUPPORTED_IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|svg|gif|avif)$/i;

// ── In-Memory Caches ──
const moduleCache = new Map();
const folderImagesCache = new Map();
const contentManifestCache = new Map();

/**
 * Cleans up local dev server artifacts (e.g. Live Server injected WebSocket script,
 * template guards, or stray comment markers) from fetched HTML fragments.
 * @param {string} html
 * @returns {string}
 */
const cleanHtmlModule = (html) => {
  if (!html) return '';
  return html
    .replace(/<!--\s*Code injected by live-server[\s\S]*?<\/script>/gi, '')
    .replace(/<template[\s\S]*?<\/template>/gi, '')
    .replace(/<!--\s*<\/body>\s*-->/gi, '')
    .replace(/<\/body>/gi, '')
    .replace(/\s*-->\s*$/g, '')
    .trim();
};

/**
 * Fetches an HTML fragment with in-memory caching.
 * @param {string} url - Path to the module file.
 * @returns {Promise<string>} Cleaned HTML string.
 */
const fetchHtmlModule = (url) => {
  if (moduleCache.has(url)) {
    return moduleCache.get(url);
  }

  const fetchPromise = (async () => {
    const res = await fetch(url, { cache: 'no-cache' }); // always revalidate, never a stale module
    if (!res.ok) {
      throw new Error(`[importHtml] Failed to load module: ${url} (${res.status})`);
    }
    return cleanHtmlModule(await res.text());
  })();

  moduleCache.set(url, fetchPromise);
  return fetchPromise;
};

/**
 * Fetches and parses content manifest JSON with in-memory caching.
 * @param {string} manifestPath
 * @returns {Promise<Record<string, string[]> | null>}
 */
const fetchContentManifest = (manifestPath = DEFAULT_CONTENT_MANIFEST_PATH) => {
  if (contentManifestCache.has(manifestPath)) {
    return contentManifestCache.get(manifestPath);
  }

  const loadTask = (async () => {
    try {
      const res = await fetch(manifestPath, { cache: 'no-cache' });
      if (!res.ok) {
        console.warn(`[importHtml] Content manifest not found: ${manifestPath} (${res.status})`);
        return null;
      }
      return await res.json();
    } catch (err) {
      console.warn(`[importHtml] Failed to parse content manifest: ${manifestPath}`, err);
      return null;
    }
  })();

  contentManifestCache.set(manifestPath, loadTask);
  return loadTask;
};

const normalizeFolderPath = (rawFolder = '') => {
  const trimmed = rawFolder.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_ASSET_BASE;

  if (
    trimmed.startsWith('assets/') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }

  return `${DEFAULT_ASSET_BASE}/${trimmed}`;
};

/**
 * Checks whether an attribute value is an explicit image path or comma-separated list.
 * @param {string} val
 * @returns {boolean}
 */
const isExplicitImageList = (val) => {
  if (!val) return false;
  return val.includes(',') || SUPPORTED_IMAGE_EXT_REGEX.test(val.trim());
};

/**
 * Picks a random image path from a comma-separated attribute value.
 * @param {string} rawVal
 * @returns {string}
 */
const pickFromExplicitImageList = (rawVal) => {
  const candidates = rawVal.split(',').map((s) => s.trim()).filter(Boolean);
  if (!candidates.length) return '';
  return candidates[Math.floor(Math.random() * candidates.length)];
};

/**
 * Parses image paths from directory index HTML or JSON response.
 * Works seamlessly with Live Server, Apache, Nginx autoindex, and manifest fallbacks.
 * @param {string} text
 * @param {string} folderPath
 * @returns {string[]}
 */
const parseImagesFromResponse = (text, folderPath) => {
  if (!text) return [];

  // 1. Try parsing JSON array if returned
  try {
    const json = JSON.parse(text);
    const list = Array.isArray(json) ? json : json.images;
    if (Array.isArray(list) && list.length) {
      return list
        .filter((file) => typeof file === 'string' && SUPPORTED_IMAGE_EXT_REGEX.test(file))
        .map((file) => (file.includes('/') ? file : `${folderPath}/${file}`));
    }
  } catch {
    // Proceed to HTML parser
  }

  // 2. Parse HTML directory listing (DOMParser)
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const discovered = [];
  const seen = new Set();

  for (const a of doc.querySelectorAll('a')) {
    const href = a.getAttribute('href');
    if (!href) continue;

    // Remove query strings and anchor fragments
    const cleanHref = href.split('?')[0].split('#')[0];
    if (!SUPPORTED_IMAGE_EXT_REGEX.test(cleanHref)) continue;

    let fullPath = cleanHref;
    if (!fullPath.startsWith('http') && !fullPath.startsWith('/')) {
      const fileName = cleanHref.replace(/^(\.\/|\/)+/, '');
      fullPath = `${folderPath}/${fileName}`;
    }

    if (!seen.has(fullPath)) {
      seen.add(fullPath);
      discovered.push(fullPath);
    }
  }

  return discovered;
};

/**
 * Discovers available images inside a folder dynamically via fetch and caching.
 * @param {string} folderPath - Normalized folder path.
 * @returns {Promise<string[]>}
 */
const fetchFolderImages = (folderPath) => {
  if (folderImagesCache.has(folderPath)) {
    return folderImagesCache.get(folderPath);
  }

  const loadTask = (async () => {
    const endpoints = [`${folderPath}/`, folderPath, `${folderPath}/manifest.json`];

    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint);
        if (res.ok) {
          const images = parseImagesFromResponse(await res.text(), folderPath);
          if (images.length) return images;
        }
      } catch {
        // Proceed to next fallback
      }
    }

    return [];
  })();

  folderImagesCache.set(folderPath, loadTask);
  return loadTask;
};

/**
 * Fisher-Yates shuffle returning a fresh copy.
 * @template T
 * @param {readonly T[]} array
 * @returns {T[]}
 */
const shuffleArray = (array) => {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

/**
 * Creates an image or content picker stream that cycles without immediate repeats.
 * @template T
 * @param {readonly T[]} pool
 * @returns {() => T | ''}
 */
const createPickerStream = (pool = []) => {
  if (!pool.length) return () => '';
  let deck = shuffleArray(pool);
  let index = 0;

  return () => {
    if (index >= deck.length) {
      deck = shuffleArray(pool);
      index = 0;
    }
    return deck[index++];
  };
};

/**
 * Applies text content and synchronizes accessible `title` attribute if present.
 * @param {Element} el
 * @param {string} text
 */
const applyDynamicText = (el, text) => {
  el.textContent = text;

  if (el.hasAttribute('title')) {
    const currentTitle = el.getAttribute('title') || '';
    el.setAttribute('title', currentTitle.startsWith('Read article:') ? `Read article: ${text}` : text);
  }
};

/**
 * Processes conditional visibility rules declared via `data-[value]="hidden"` on the placeholder.
 * Removes matching elements from the cloned template to guarantee clean layout and zero layout thrashing.
 * @param {Element} placeholder
 * @param {DocumentFragment} clone
 */
const applyVisibilityRules = (placeholder, clone) => {
  for (const attr of placeholder.attributes) {
    if (!attr.name.startsWith('data-')) continue;
    const isHidden = attr.value.trim().toLowerCase() === 'hidden';
    const selector = isHidden ? `[${attr.name}]` : `[${attr.name}="hidden"]`;
    clone.querySelectorAll(selector).forEach((target) => target.remove());
  }

  // Strip flag attributes from remaining elements for pure semantic HTML
  clone.querySelectorAll('[data-brandcontent], [data-category]').forEach((target) => {
    target.removeAttribute('data-brandcontent');
    target.removeAttribute('data-category');
  });
};

/**
 * Pre-fetches all required image pools for a module instance.
 * Placeholder attribute takes highest priority if specified.
 * @param {Element} placeholder
 * @param {DocumentFragment} templateContent
 * @returns {Promise<Map<string, string[]>>}
 */
const preloadModuleImagePools = async (placeholder, templateContent) => {
  const folderSet = new Set();
  const placeholderFolder = placeholder.getAttribute(THUMBNAIL_ATTR);

  if (placeholderFolder && !isExplicitImageList(placeholderFolder)) {
    folderSet.add(normalizeFolderPath(placeholderFolder));
  } else {
    templateContent.querySelectorAll(`[${THUMBNAIL_ATTR}]`).forEach((el) => {
      const val = el.getAttribute(THUMBNAIL_ATTR);
      if (val && !isExplicitImageList(val)) {
        folderSet.add(normalizeFolderPath(val));
      } else if (!val) {
        folderSet.add(DEFAULT_ASSET_BASE);
      }
    });
  }

  const pools = new Map();
  await Promise.all(
    Array.from(folderSet, async (folder) => {
      pools.set(folder, await fetchFolderImages(folder));
    })
  );

  return pools;
};

/**
 * Pre-fetches content manifest and creates picker streams for declared categories.
 * @param {Element} placeholder
 * @param {DocumentFragment} templateContent
 * @returns {Promise<Map<string, () => string>>}
 */
const preloadModuleContentPickers = async (placeholder, templateContent) => {
  const contentElements = templateContent.querySelectorAll(`[${CONTENT_ATTR}]`);
  if (!contentElements.length) return new Map();

  const manifestPath = placeholder.getAttribute(CONTENT_MANIFEST_ATTR) || DEFAULT_CONTENT_MANIFEST_PATH;
  const manifest = await fetchContentManifest(manifestPath);
  if (!manifest) return new Map();

  const pickers = new Map();
  contentElements.forEach((el) => {
    const cat = (el.getAttribute(CONTENT_ATTR) || '').trim();
    if (!cat || pickers.has(cat)) return;

    const list = manifest[cat];
    if (Array.isArray(list) && list.length) {
      pickers.set(cat, createPickerStream(list));
    }
  });

  return pickers;
};

/**
 * Resolves the thumbnail `src` for an image element inside a module.
 * @param {string | null} placeholderFolder
 * @param {string | null} elementAttr
 * @param {Map<string, () => string>} imagePickers
 * @returns {string}
 */
const resolveModuleThumbnail = (placeholderFolder, elementAttr, imagePickers) => {
  const sourceSpec = placeholderFolder || elementAttr;

  if (sourceSpec) {
    if (isExplicitImageList(sourceSpec)) {
      return pickFromExplicitImageList(sourceSpec);
    }
    const picker = imagePickers.get(normalizeFolderPath(sourceSpec));
    return picker ? picker() : '';
  }

  const defaultPicker = imagePickers.get(DEFAULT_ASSET_BASE);
  return defaultPicker ? defaultPicker() : '';
};

/**
 * Renders multiple instances of a module template using DocumentFragment.
 * @param {string} htmlTemplate - Raw HTML module string.
 * @param {number} count - Number of items to generate.
 * @param {Element} placeholder - The placeholder element.
 * @returns {Promise<DocumentFragment>}
 */
const renderModuleItems = async (htmlTemplate, count, placeholder) => {
  const fragment = document.createDocumentFragment();
  const template = document.createElement('template');
  template.innerHTML = htmlTemplate;

  // Preload assets and content manifests in parallel
  const [imagePools, contentPickers] = await Promise.all([
    preloadModuleImagePools(placeholder, template.content),
    preloadModuleContentPickers(placeholder, template.content)
  ]);

  const imagePickers = new Map();
  imagePools.forEach((pool, folder) => {
    if (pool.length) {
      imagePickers.set(folder, createPickerStream(pool));
    }
  });

  const placeholderFolder = placeholder.getAttribute(THUMBNAIL_ATTR);

  for (let i = 0; i < count; i++) {
    const clone = template.content.cloneNode(true);

    // ── 0. Process Visibility Rules (data-[value]="hidden") ──
    applyVisibilityRules(placeholder, clone);

    // ── 1. Process Dynamic Thumbnails ──
    clone.querySelectorAll(`[${THUMBNAIL_ATTR}]`).forEach((img) => {
      const chosenSrc = resolveModuleThumbnail(placeholderFolder, img.getAttribute(THUMBNAIL_ATTR), imagePickers);
      if (chosenSrc) {
        img.setAttribute('src', chosenSrc);
      }

      // CRITICAL: Remove attribute so subsequent standalone scanning never mutates rendered module images
      img.removeAttribute(THUMBNAIL_ATTR);
    });

    // ── 2. Process Dynamic Content (news-title, news-sapo, etc.) ──
    clone.querySelectorAll(`[${CONTENT_ATTR}]`).forEach((el) => {
      const category = (el.getAttribute(CONTENT_ATTR) || '').trim();
      const picker = contentPickers.get(category);

      if (picker) {
        const text = picker();
        if (text) {
          applyDynamicText(el, text);

          // If title inside an article card, also keep thumb link tooltip in sync
          if (category === 'news-title') {
            const thumbLink = el.closest('.article-card')?.querySelector('.article-card__thumb-link');
            if (thumbLink) {
              thumbLink.setAttribute('title', `Read article: ${text}`);
            }
          }
        }
      }

      // CRITICAL: Remove attribute once populated
      el.removeAttribute(CONTENT_ATTR);
    });

    fragment.appendChild(clone);
  }

  return fragment;
};

/**
 * Randomizes any standalone `[data-dynamic-thumbnail]` elements that exist natively outside modules.
 */
const randomizeStandaloneThumbnails = async () => {
  const standaloneElements = document.querySelectorAll(`img[${THUMBNAIL_ATTR}]`);
  if (!standaloneElements.length) return;

  const folderGroups = new Map();

  standaloneElements.forEach((img) => {
    const rawVal = img.getAttribute(THUMBNAIL_ATTR);
    if (isExplicitImageList(rawVal)) {
      const chosen = pickFromExplicitImageList(rawVal);
      if (chosen) {
        img.setAttribute('src', chosen);
        img.removeAttribute(THUMBNAIL_ATTR);
      }
      return;
    }

    const folder = normalizeFolderPath(rawVal);
    if (!folderGroups.has(folder)) {
      folderGroups.set(folder, []);
    }
    folderGroups.get(folder).push(img);
  });

  await Promise.all(
    Array.from(folderGroups, async ([folder, imgs]) => {
      const images = await fetchFolderImages(folder);
      if (!images.length) return;
      const picker = createPickerStream(images);
      imgs.forEach((img) => {
        img.setAttribute('src', picker());
        img.removeAttribute(THUMBNAIL_ATTR);
      });
    })
  );
};

/**
 * Populates any standalone `[data-dynamic-content]` elements that exist natively outside modules.
 */
const randomizeStandaloneContent = async () => {
  const standaloneElements = document.querySelectorAll(`[${CONTENT_ATTR}]`);
  if (!standaloneElements.length) return;

  const manifest = await fetchContentManifest(DEFAULT_CONTENT_MANIFEST_PATH);
  if (!manifest) return;

  const pickers = new Map();

  standaloneElements.forEach((el) => {
    const category = (el.getAttribute(CONTENT_ATTR) || '').trim();
    if (!category || !Array.isArray(manifest[category])) return;

    if (!pickers.has(category)) {
      pickers.set(category, createPickerStream(manifest[category]));
    }

    const text = pickers.get(category)();
    if (text) {
      applyDynamicText(el, text);
    }

    el.removeAttribute(CONTENT_ATTR);
  });
};

/**
 * Queries all module placeholders, fetches fragments, dynamically resolves assets and content,
 * and performs atomic DOM replacement.
 */
export const importHtmlModules = async () => {
  const placeholders = document.querySelectorAll(`[${MODULE_ATTR}]`);

  if (placeholders.length) {
    await Promise.all(
      [...placeholders].map(async (el) => {
        const modulePath = el.getAttribute(MODULE_ATTR);
        if (!modulePath) return;

        const parsedCount = parseInt(el.getAttribute(ITEM_COUNT_ATTR), 10);
        const count = Number.isInteger(parsedCount) && parsedCount > 0 ? parsedCount : 1;

        try {
          const html = await fetchHtmlModule(modulePath);
          const fragment = await renderModuleItems(html, count, el);
          el.replaceWith(fragment);
        } catch (err) {
          console.warn(err.message);
        }
      })
    );
  }

  // Handle any remaining standalone dynamic thumbnails and content outside modules
  await Promise.all([
    randomizeStandaloneThumbnails(),
    randomizeStandaloneContent()
  ]);

  // Notify downstream scripts
  window.WCA_PAGE_READY = true;
  document.dispatchEvent(new CustomEvent('htmlModulesLoaded'));
};

// Ensure page logic runs when HTML modules have finished loading (Dev / Mock environment)
document.addEventListener('htmlModulesLoaded', async () => {
  if (typeof window.initApp === 'function') {
    window.initApp();
    return;
  }
  try {
    // same URL as the <script> in home.html, so the bundle is never loaded twice or from an old cache
    await import(`./init-dist.js?v=${window.WCA_VERSION || ''}`);
    window.initApp?.();
  } catch (err) {
    console.warn('[importHtml] Failed to run page logic on htmlModulesLoaded:', err);
  }
});

// Automatic execution upon script load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', importHtmlModules, { once: true });
} else {
  importHtmlModules();
}
