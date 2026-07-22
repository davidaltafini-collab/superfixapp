export enum JobCategory {
    ELECTRICIAN = 'Electrician',
    PLUMBER = 'Instalator',
    MECHANIC = 'Mecanic',
    CLEANER = 'Curățenie',
    PAINTER = 'Zugrav',
    CARPENTER = 'Tâmplar',
    LOCKSMITH = 'Lăcătuș',
    OTHER = 'Altele'
}

export interface Review {
    id: string;
    clientName: string;
    rating: number;
    comment: string;
    date: string | Date;
    heroId: string;
}

export interface Hero {
    id: string;
    slug?: string;
    alias: string;
    realName?: string;
    description: string;
    category: JobCategory | string;
    hourlyRate: number;
    imageUrl?: string;
    phone?: string;
    email?: string;

    powers?: string;
    location?: string;

    // Array de coduri de județ e.g. ["B", "IF"]
    actionAreas?: string[];

    avatarUrl?: string;
    videoUrl?: string;
    trustFactor: number;
    missionsCompleted: number;
    reviews?: Review[];

    // Auth info
    username?: string;
}

export interface ServiceRequest {
    id: string;
    clientName: string;
    clientPhone: string;
    clientEmail?: string;
    description: string;

    // Locație client (S3) — pentru ca eroul să navigheze direct (Waze/Maps) la adresa lucrării.
    address?: string;
    lat?: number;
    lng?: number;

    status: 'PENDING' | 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'REJECTED';
    photoBefore?: string;
    photoAfter?: string;

    date: string | Date;
    heroId: string;
    clientNonce?: string;
    hero?: Hero;
}
