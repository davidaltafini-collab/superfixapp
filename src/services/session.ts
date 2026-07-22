// Mic bus de evenimente pentru expirarea sesiunii (token 401).
// dataService emite, ecranele (portal/admin) se abonează ca să trimită userul la login.
type Listener = () => void;
const listeners = new Set<Listener>();

export const onSessionExpired = (cb: Listener): (() => void) => {
    listeners.add(cb);
    return () => {
        listeners.delete(cb);
    };
};

export const emitSessionExpired = () => {
    listeners.forEach((l) => {
        try {
            l();
        } catch {
            /* noop */
        }
    });
};
