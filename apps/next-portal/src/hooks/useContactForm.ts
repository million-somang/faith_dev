'use client';

import { useCallback, useState } from 'react';
import type {
  ContactApiResponse,
  ContactLocale,
  ContactSubmitRequest,
  ContactSubmitResult,
} from '@/types/contact.types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

const FALLBACK_ERRORS: Record<
  ContactLocale,
  {
    rateLimited: string;
    badRequest: string;
    networkError: string;
    unknownError: string;
  }
> = {
  ko: {
    rateLimited: '단시간에 너무 많은 문의를 보냈습니다. 잠시 후 다시 시도해 주세요.',
    badRequest: '입력 내용을 다시 확인해 주세요.',
    networkError: '서버와 연결할 수 없습니다. 잠시 후 다시 시도하거나 contact@veranex.app로 메일을 보내 주세요.',
    unknownError: '문의 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  },
  en: {
    rateLimited: 'Too many requests sent in a short time. Please try again later.',
    badRequest: 'Please check your input and try again.',
    networkError: 'Unable to reach the server. Please try again later or email contact@veranex.app.',
    unknownError: 'Failed to submit your inquiry. Please try again later.',
  },
  ja: {
    rateLimited: '短時間に送信が集中しました。しばらくしてからもう一度お試しください。',
    badRequest: '入力内容をご確認のうえ、もう一度お試しください。',
    networkError: 'サーバーに接続できませんでした。しばらく待つか、contact@veranex.app まで直接ご連絡ください。',
    unknownError: '送信中にエラーが発生しました。時間をおいて再度お試しください。',
  },
};

function isContactApiResponse(value: unknown): value is ContactApiResponse {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  if (record.success === true) {
    if (typeof record.data !== 'object' || record.data === null) return false;
    const data = record.data as Record<string, unknown>;
    return typeof data.id === 'number' && typeof data.mailSent === 'boolean';
  }
  if (record.success === false) {
    if (typeof record.error !== 'object' || record.error === null) return false;
    const err = record.error as Record<string, unknown>;
    return typeof err.code === 'number' && typeof err.message === 'string';
  }
  return false;
}

export interface UseContactFormReturn {
  isSubmitting: boolean;
  submittedId: number | null;
  mailSent: boolean;
  error: string | null;
  submitInquiry: (payload: ContactSubmitRequest) => Promise<ContactSubmitResult | null>;
  reset: () => void;
}

export function useContactForm(): UseContactFormReturn {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);
  const [mailSent, setMailSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setSubmittedId(null);
    setMailSent(false);
    setError(null);
  }, []);

  const submitInquiry = useCallback(
    async (payload: ContactSubmitRequest): Promise<ContactSubmitResult | null> => {
      const messages = FALLBACK_ERRORS[payload.locale] ?? FALLBACK_ERRORS.ko;
      setIsSubmitting(true);
      setError(null);

      try {
        const res = await fetch(`${API_BASE_URL}/api/contact`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        let parsed: unknown = null;
        try {
          parsed = await res.json();
        } catch {
          parsed = null;
        }

        if (isContactApiResponse(parsed)) {
          if (res.ok && parsed.success) {
            setSubmittedId(parsed.data.id);
            setMailSent(parsed.data.mailSent);
            return parsed.data;
          }
          if (!parsed.success) {
            if (res.status === 429 || parsed.error.code === 429) {
              setError(messages.rateLimited);
            } else if (res.status === 400 || parsed.error.code === 400) {
              setError(parsed.error.message || messages.badRequest);
            } else {
              setError(parsed.error.message || messages.unknownError);
            }
            return null;
          }
        }

        if (res.status === 429) {
          setError(messages.rateLimited);
        } else if (res.status === 400) {
          setError(messages.badRequest);
        } else {
          setError(messages.unknownError);
        }
        return null;
      } catch {
        setError(messages.networkError);
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  return {
    isSubmitting,
    submittedId,
    mailSent,
    error,
    submitInquiry,
    reset,
  };
}
