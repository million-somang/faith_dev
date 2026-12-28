export type ContactLocale = 'ko' | 'en' | 'ja';

export interface ContactInquiryInput {
    name: string;
    email: string;
    subject: string;
    message: string;
    locale: ContactLocale;
}

export interface ContactSubmitResult {
    id: number;
    mailSent: boolean;
}

export interface ContactSubmissionMeta {
    ipAddress: string;
    userAgent: string;
}
