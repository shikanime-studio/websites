/**
 * Runs before each file of tests in a browser. Files that run after each
 * other share what is stored. A module that reads its settings only once, as it
 * loads, would get those of the file before: a `beforeEach` comes too late.
 */
localStorage.clear();
sessionStorage.clear();
