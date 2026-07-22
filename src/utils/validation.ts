export const isValidEmail = (email: string): boolean =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// Telefon RO: 07xxxxxxxx, +407xxxxxxxx, 0040..., sau fix 0xxxxxxxxx (10 cifre).
export const isValidPhoneRo = (phone: string): boolean => {
    const p = phone.replace(/[\s.\-()]/g, '');
    return /^(\+?40|0)7\d{8}$/.test(p) || /^0\d{9}$/.test(p);
};
