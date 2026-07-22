import { COMPANY } from '../config/company';

export type LegalBlock =
    | { type: 'h'; text: string }
    | { type: 'p'; text: string }
    | { type: 'ul'; items: string[] };

export interface LegalDoc {
    title: string;
    lastUpdated: string;
    blocks: LegalBlock[];
}

export const LEGAL_DOCS: Record<string, LegalDoc> = {
    terms: {
        title: 'Termeni și Condiții de Utilizare',
        lastUpdated: '13.07.2026',
        blocks: [
            { type: 'h', text: '1. Introducere' },
            { type: 'p', text: 'Bun venit pe SUPERFIX. Acești termeni reglementează utilizarea platformei noastre, care conectează clienții cu prestatori de servicii independenți ("Eroi").' },
            { type: 'p', text: `Platforma este operată de ${COMPANY.legalName}, cu sediul în ${COMPANY.address}, ${COMPANY.city}, CUI ${COMPANY.cui}, ${COMPANY.regCom}.` },
            { type: 'h', text: '2. Natura Serviciului (Intermediere)' },
            { type: 'p', text: 'Superfix acționează strict ca un intermediar tehnologic. Noi nu suntem angajatorul Eroilor și nu prestăm direct serviciile de reparații.' },
            { type: 'ul', items: [
                'Contractul de prestări servicii se încheie direct între Client și Erou.',
                'Superfix nu oferă garanții pentru calitatea lucrărilor efectuate de Eroi. Responsabilitatea legală și calitativă aparține în totalitate Eroului.',
                'Orice dispută referitoare la lucrare se rezolvă între Client și Erou.',
            ] },
            { type: 'h', text: '3. Plăți și Costuri' },
            { type: 'ul', items: [
                'Utilizarea platformei pentru clienți este momentan gratuită.',
                'Plata pentru serviciile prestate se face direct către Erou (Cash, Transfer, Card).',
                'Superfix nu procesează plățile și nu percepe comisioane din tranzacțiile directe Client-Erou.',
                'Pentru Eroi, listarea publică costă 25 RON/lună și se reînnoiește automat după expirarea oricărei perioade gratuite. Anularea oprește reînnoirea, iar profilul rămâne listat până la finalul perioadei deja plătite.',
                'Datele cardului sunt introduse și procesate exclusiv în mediul securizat al procesatorului de plăți. Superfix păstrează numai tokenul tehnic criptat și masca necesară afișării.',
                'Invitațiile pot acorda 12 luni gratuite invitatului după aprobarea contului și verificarea cardului. Persoana care invită primește beneficiul configurat doar pentru invitați validați.',
                'Comisioanele recruiterilor se calculează exclusiv din plăți de abonament încasate efectiv; rambursările și chargeback-urile anulează comisionul aferent.',
            ] },
            { type: 'h', text: '4. Sistemul "Trust Factor" și Clasamentul' },
            { type: 'p', text: 'Pentru a menține calitatea, Superfix folosește un sistem automat de evaluare numit Trust Factor. Acesta pornește de la 50 de puncte și variază în funcție de activitate.' },
            { type: 'h', text: '5. Conținut și Drepturi de Autor (Poze/Video)' },
            { type: 'p', text: 'Prin încărcarea fotografiilor sau videoclipurilor pe platformă, utilizatorii acordă Superfix o licență neexclusivă, gratuită și perpetuă de a utiliza aceste materiale în scopuri de promovare, marketing și analiză internă.' },
            { type: 'h', text: '6. Moderare și Fraudă' },
            { type: 'p', text: 'Ne rezervăm dreptul de a șterge conturi, recenzii sau conținut fără preaviz dacă suspectăm activități frauduloase.' },
        ],
    },
    privacy: {
        title: 'Politica de Confidențialitate (GDPR)',
        lastUpdated: '13.07.2026',
        blocks: [
            { type: 'h', text: '1. Operatorul de Date' },
            { type: 'p', text: `Datele sunt prelucrate de ${COMPANY.legalName}. Pentru orice solicitare GDPR, ne puteți contacta la ${COMPANY.supportEmail}.` },
            { type: 'h', text: '2. Ce date colectăm și de ce?' },
            { type: 'ul', items: [
                'Nume și Prenume: Pentru identificarea părților.',
                'Număr de Telefon: Pentru a facilita legătura urgentă între Erou și Client.',
                'Adresa de Email: Pentru confirmări de comenzi și notificări de sistem.',
                'Adresa Intervenției: Necesară Eroului pentru a ajunge la locație.',
                'Materiale Vizuale (Foto/Video): Pentru documentarea stării lucrării (Before/After).',
                'Date de plată tehnice: token criptat, mască de card, statusuri și jurnal de tranzacții; nu stocăm numărul complet al cardului sau codul CVV.',
                'Date recruiter: identitate, contact și IBAN criptat, folosite pentru verificare, calculul comisioanelor și plăți.',
            ] },
            { type: 'h', text: '3. Stocarea Datelor' },
            { type: 'p', text: 'Datele sunt stocate pe servere situate în România, asigurând protecția conform standardelor UE.' },
            { type: 'h', text: '4. Drepturile Tale' },
            { type: 'p', text: 'Conform GDPR, ai dreptul la informare, acces, rectificare, ștergere ("dreptul de a fi uitat") și portabilitate.' },
        ],
    },
    cookies: {
        title: 'Politica de Cookies și Stocare Locală',
        lastUpdated: '24.05.2026',
        blocks: [
            { type: 'h', text: '1. Ce tehnologii folosim?' },
            { type: 'p', text: 'Superfix folosește tehnologii de stocare locală pentru a asigura funcționarea corectă a aplicației.' },
            { type: 'h', text: '2. Scopul Stocării' },
            { type: 'ul', items: [
                'Autentificare: Stocăm un token securizat pentru a te menține logat.',
                'Securitate și Anti-Spam: Prevenirea votării multiple abuzive (recenzii unice).',
                'Performanță: Reținem preferințele tale de afișare.',
            ] },
            { type: 'h', text: '3. Gestionare' },
            { type: 'p', text: 'Aceste fișiere sunt strict necesare pentru funcționarea tehnică a platformei.' },
        ],
    },
    gdpr: {
        title: 'Drepturile Tale',
        lastUpdated: '24.05.2026',
        blocks: [
            { type: 'p', text: 'Această secțiune rezumă drepturile tale conform Regulamentului 2016/679 (GDPR).' },
            { type: 'ul', items: [
                'Dreptul de acces: Poți cere o copie a datelor pe care le avem despre tine.',
                'Dreptul la rectificare: Poți cere corectarea datelor greșite.',
                'Dreptul la ștergere: Poți cere ștergerea contului și a datelor asociate.',
            ] },
            { type: 'p', text: `Pentru a exercita oricare dintre aceste drepturi, te rugăm să trimiți un email la ${COMPANY.supportEmail}.` },
        ],
    },
};
