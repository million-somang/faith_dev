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

export interface ContactSubmitRequest extends ContactInquiryInput {
  website?: string;
}

export interface ContactApiSuccessResponse {
  success: true;
  data: ContactSubmitResult;
}

export interface ContactApiErrorResponse {
  success: false;
  error: {
    code: number;
    message: string;
  };
}

export type ContactApiResponse = ContactApiSuccessResponse | ContactApiErrorResponse;
