/**
 * Each file of tests starts with nothing kept. Files take turns in one browser,
 * and a module may read what the last one left before a `beforeEach` runs.
 */
localStorage.clear();
sessionStorage.clear();
