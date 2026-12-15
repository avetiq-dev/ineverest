import { ref } from "vue";

/**
 * Tracks whether an <img> has fully loaded. Also handles images the browser
 * finished loading (e.g. from cache) before the ref callback ran.
 */
export function useImageReady() {
  const status = ref("loading");

  function onImgRef(img) {
    if (img && img.complete) status.value = img.naturalWidth > 0 ? "ready" : "error";
  }

  function onLoad() {
    status.value = "ready";
  }

  function onError() {
    status.value = "error";
  }

  return { status, onImgRef, onLoad, onError };
}

/** Resolves once the image at `src` has fully downloaded (false on error). */
export function preloadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}
