// This module handles all interactions with localStorage.
class Storage {
    get(key) {
        const item = localStorage.getItem(key);
        try {
            // Attempt to parse JSON, otherwise return the raw item
            return JSON.parse(item);
        } catch (e) {
            return item;
        }
    }

    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            console.error(`Failed to save to localStorage: ${key}`, e);
        }
    }
}
