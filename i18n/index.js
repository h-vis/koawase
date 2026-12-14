import { ja } from "./ja.js";
import { en } from "./en.js";

const TABLES = { ja, en };

let language = "ja";
const listeners = new Set();

export function getLanguage() {
  return language;
}

export function setLanguage(next) {
  language = next === "en" ? "en" : "ja";
  for (const listener of listeners) listener(language);
  return language;
}

export function onLanguage(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function t(key) {
  const table = TABLES[language] || ja;
  if (Object.prototype.hasOwnProperty.call(table, key)) return table[key];
  if (Object.prototype.hasOwnProperty.call(ja, key)) return ja[key];
  return key;
}

export function hasKey(key) {
  return Object.prototype.hasOwnProperty.call(ja, key);
}
