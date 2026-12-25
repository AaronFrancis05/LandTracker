const available = () => typeof localStorage !== "undefined";

export const sessionStorage = {
    getItem: async (key: string) => (available() ? localStorage.getItem(key) : null),
    setItem: async (key: string, value: string) => {
        if (available()) localStorage.setItem(key, value);
    },
    removeItem: async (key: string) => {
        if (available()) localStorage.removeItem(key);
    },
};
