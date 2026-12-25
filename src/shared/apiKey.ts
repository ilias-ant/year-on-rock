/** One message for any key that won't work, whether it can't be a key or theCrag turned it down. */
export const WRONG_KEY = "This API key isn't valid. Check you copied the whole Logbook Read key from theCrag.";

/**
 * Keys are opaque tokens. The browser checks before sending anything, and the server checks again,
 * since a key goes into a request header and must not smuggle in anything else.
 */
export const validKey = (key: string) => /^[\x21-\x7e]{8,200}$/.test(key);
