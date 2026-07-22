// Date firmă / juridice — citite din .env (EXPO_PUBLIC_*). Le completezi tu în `.env`.
// Sunt date publice (apar în paginile legale / footer), deci e ok să fie în bundle.
// Fallback-urile sunt placeholdere până completezi .env.

export const COMPANY = {
    name: process.env.EXPO_PUBLIC_COMPANY_NAME || 'Superfix',
    legalName: process.env.EXPO_PUBLIC_COMPANY_LEGAL || '[NUME FIRMA SRL]',
    cui: process.env.EXPO_PUBLIC_COMPANY_CUI || '[CUI]',
    regCom: process.env.EXPO_PUBLIC_COMPANY_REG || '[J.../.../...]',
    address: process.env.EXPO_PUBLIC_COMPANY_ADDRESS || '[ADRESA SEDIU]',
    city: process.env.EXPO_PUBLIC_COMPANY_CITY || '[ORAȘ, ROMÂNIA]',
    supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL || 'suport@superfix.ro',
};
