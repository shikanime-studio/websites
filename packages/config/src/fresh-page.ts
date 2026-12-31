/**
 * Runs before each file of tests in a browser. They share one page's storage,
 * and a module may read it as it loads, before any `beforeEach`.
 */
localStorage.clear();
sessionStorage.clear();
