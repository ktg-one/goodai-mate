// The splash (components/ui/Preloader.tsx) plays once per browser session. This key marks that it has,
// and the inline script below runs before first paint so a repeat load never flashes the overlay.
export const PRELOADER_SEEN_KEY = "goodai:preloaded";

export const PRELOADER_SEEN_SCRIPT = `try{if(sessionStorage.getItem(${JSON.stringify(PRELOADER_SEEN_KEY)})==="1")document.documentElement.dataset.preloaderSeen="true"}catch(e){}`;
