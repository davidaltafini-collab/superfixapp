// Fallback temporar pentru afișare când un backend vechi nu trimite încă oferta.
// Checkout-ul nu pornește fără termsVersion primit de la server.
export const BILLING = {
    listingPrice: Number(process.env.EXPO_PUBLIC_LISTING_PRICE || 25),
    currency: process.env.EXPO_PUBLIC_LISTING_CURRENCY || 'RON',
    interval: 'month',
    freeMonths: 12, // fallback de afișare; regulile efective vin din backend/admin
};

// Stările posibile ale abonamentului unui erou.
export type SubscriptionStatus =
    | 'NONE' // fără card/abonament — profil nelistat
    | 'FREE' // an gratuit activ (prin cod promo)
    | 'ACTIVE' // abonament plătit lunar
    | 'PAST_DUE' // o plată a eșuat (perioadă de grație)
    | 'ACTION_REQUIRED' // cardul trebuie revalidat prin checkout hosted
    | 'PAYMENT_REVIEW' // rezultat incert; se verifică în Netopia înainte de retry
    | 'CANCELLED'; // anulat — profil arhivat

export interface SubscriptionState {
    status: SubscriptionStatus;
    archived: boolean;
    subscriptionEndsAt?: string | null; // FREE: când expiră anul gratuit; ACTIVE: finalul perioadei
    nextChargeAt?: string | null;
    cancelAtPeriodEnd: boolean;
    hasCard: boolean;
    cardMask?: string | null;
    priceBani?: number | null;
    currency?: string | null;
    interval?: string | null;
    termsVersion?: string | null;
}
