'use client';

import React, { useState } from 'react';
import { useContactForm } from '@/hooks/useContactForm';
import type { ContactLocale } from '@/types/contact.types';

interface ContactFormProps {
  locale: ContactLocale;
}

interface LocalizedCopy {
  bannerLead: string;
  bannerFallbackPrefix: string;
  bannerFallbackSuffix: string;
  nameLabel: string;
  namePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  subjectLabel: string;
  subjectOptional: string;
  subjectPlaceholder: string;
  messageLabel: string;
  messagePlaceholder: string;
  submitButton: string;
  submittingButton: string;
  fallbackText: string;
  fallbackLinkLabel: string;
  successTitle: string;
  successDescriptionWithMail: string;
  successDescriptionStored: string;
  receiptLabel: string;
  writeAnotherButton: string;
  validation: {
    nameLength: string;
    emailInvalid: string;
    subjectLength: string;
    messageLength: string;
  };
}

const COPY: Record<ContactLocale, LocalizedCopy> = {
  ko: {
    bannerLead: '아래 양식을 작성하여 제출하시면 VERA 운영팀에 문의가 바로 접수됩니다.',
    bannerFallbackPrefix: '직접 메일 발송이 필요하시면',
    bannerFallbackSuffix: '로 보내실 수 있습니다.',
    nameLabel: '성함 / 닉네임',
    namePlaceholder: '홍길동',
    emailLabel: '회신받으실 이메일',
    emailPlaceholder: 'example@domain.com',
    subjectLabel: '문의 제목',
    subjectOptional: '선택',
    subjectPlaceholder: '문의하실 내용의 제목을 입력해 주세요',
    messageLabel: '문의 내용',
    messagePlaceholder: '상세한 문의 내용이나 오류 제보 사항을 남겨주시면 빠르게 확인해 드리겠습니다.',
    submitButton: '문의 접수하기',
    submittingButton: '문의 접수 중...',
    fallbackText: '양식 전송이 원활하지 않다면 공식 이메일로 직접 보내 주세요:',
    fallbackLinkLabel: '이메일 앱으로 보내기 (contact@veranex.app)',
    successTitle: '문의가 정상적으로 접수되었습니다',
    successDescriptionWithMail:
      '보내주신 소중한 의견을 운영팀에 전달했습니다. 영업일 기준 24시간 이내에 기재하신 이메일로 회신드리겠습니다.',
    successDescriptionStored:
      '문의 내용이 안전하게 접수 및 저장되었습니다. 운영팀이 확인 후 기재하신 이메일로 회신드리겠습니다.',
    receiptLabel: '접수 번호',
    writeAnotherButton: '새 문의 작성하기',
    validation: {
      nameLength: '성함 또는 닉네임은 2자 이상 60자 이하로 입력해 주세요.',
      emailInvalid: '유효한 회신 이메일 주소를 입력해 주세요 (120자 이하).',
      subjectLength: '문의 제목은 120자 이하로 입력해 주세요.',
      messageLength: '문의 내용은 5자 이상 3,000자 이하로 입력해 주세요.',
    },
  },
  en: {
    bannerLead: 'Submit the form below and your inquiry will be delivered directly to the VERA team.',
    bannerFallbackPrefix: 'You can also write directly to',
    bannerFallbackSuffix: '.',
    nameLabel: 'Name / Nickname',
    namePlaceholder: 'Alex Kim',
    emailLabel: 'Reply Email',
    emailPlaceholder: 'you@example.com',
    subjectLabel: 'Subject',
    subjectOptional: 'Optional',
    subjectPlaceholder: 'Brief summary of your inquiry',
    messageLabel: 'Message',
    messagePlaceholder: 'Share details about your question, bug report, or feedback.',
    submitButton: 'Send Inquiry',
    submittingButton: 'Sending...',
    fallbackText: 'Prefer your own email client? Reach us directly at:',
    fallbackLinkLabel: 'Open email app (contact@veranex.app)',
    successTitle: 'Your inquiry has been received',
    successDescriptionWithMail:
      'Thank you for reaching out. Our team has received your message and will reply to your email within 1 business day.',
    successDescriptionStored:
      'Your inquiry has been safely recorded. Our team will review it and respond to your email shortly.',
    receiptLabel: 'Reference ID',
    writeAnotherButton: 'Submit Another Inquiry',
    validation: {
      nameLength: 'Please enter a name between 2 and 60 characters.',
      emailInvalid: 'Please enter a valid email address (up to 120 characters).',
      subjectLength: 'Subject must be 120 characters or fewer.',
      messageLength: 'Message must be between 5 and 3,000 characters.',
    },
  },
  ja: {
    bannerLead: '以下のフォームから送信すると、VERA運営チームへお問い合わせ内容が直接届きます。',
    bannerFallbackPrefix: '直接メールをお送りいただく場合は',
    bannerFallbackSuffix: 'までご連絡ください。',
    nameLabel: 'お名前 / ニックネーム',
    namePlaceholder: '山田 太郎',
    emailLabel: '返信先メールアドレス',
    emailPlaceholder: 'example@domain.com',
    subjectLabel: '件名',
    subjectOptional: '任意',
    subjectPlaceholder: 'お問い合わせの件名をご入力ください',
    messageLabel: 'お問い合わせ内容',
    messagePlaceholder: 'ご質問や不具合の詳細・改善のご要望などをお知らせください。',
    submitButton: 'お問い合わせを送信する',
    submittingButton: '送信中...',
    fallbackText: 'フォーム送信がうまくいかない場合は、公式メールをご利用ください：',
    fallbackLinkLabel: 'メールアプリで開く (contact@veranex.app)',
    successTitle: 'お問い合わせを受け付けました',
    successDescriptionWithMail:
      'ご連絡ありがとうございます。運営チームへ内容を送信いたしました。原則1営業日以内にご入力のメールアドレスへご返信いたします。',
    successDescriptionStored:
      'お問い合わせ内容を安全に記録いたしました。運営チームが確認のうえ、ご入力のメールアドレスへご連絡いたします。',
    receiptLabel: '受付番号',
    writeAnotherButton: '別のお問い合わせを作成する',
    validation: {
      nameLength: 'お名前・ニックネームは2文字以上60文字以内でご入力ください。',
      emailInvalid: '有効なメールアドレス（120文字以内）をご入力ください。',
      subjectLength: '件名は120文字以内でご入力ください。',
      messageLength: 'お問い合わせ内容は5文字以上3,000文字以内でご入力ください。',
    },
  },
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ContactForm({ locale }: ContactFormProps) {
  const copy = COPY[locale];
  const { isSubmitting, submittedId, mailSent, error, submitInquiry, reset } = useContactForm();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const validateFields = (): string | null => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2 || trimmedName.length > 60) {
      return copy.validation.nameLength;
    }
    if (trimmedEmail.length > 120 || !EMAIL_PATTERN.test(trimmedEmail)) {
      return copy.validation.emailInvalid;
    }
    if (trimmedSubject.length > 120) {
      return copy.validation.subjectLength;
    }
    if (trimmedMessage.length < 5 || trimmedMessage.length > 3000) {
      return copy.validation.messageLength;
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const clientError = validateFields();
    if (clientError) {
      setValidationError(clientError);
      return;
    }

    setValidationError(null);

    const result = await submitInquiry({
      name: name.trim(),
      email: email.trim(),
      subject: subject.trim(),
      message: message.trim(),
      locale,
      website,
    });

    if (result) {
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setWebsite('');
    }
  };

  const handleReset = () => {
    setValidationError(null);
    reset();
  };

  if (submittedId !== null) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <i className="fas fa-check text-base" aria-hidden="true"></i>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-black text-slate-900">{copy.successTitle}</h3>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {mailSent ? copy.successDescriptionWithMail : copy.successDescriptionStored}
            </p>
            {submittedId > 0 && (
              <p className="text-xs font-mono font-bold text-emerald-800 pt-1">
                {copy.receiptLabel}: #{submittedId}
              </p>
            )}
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-emerald-200/80">
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 font-bold text-xs sm:text-sm hover:bg-emerald-100/60 transition-colors cursor-pointer"
          >
            {copy.writeAnotherButton}
          </button>
          <a
            href="mailto:contact@veranex.app"
            className="text-xs font-semibold text-slate-600 hover:text-blue-700 underline underline-offset-2"
          >
            contact@veranex.app
          </a>
        </div>
      </div>
    );
  }

  const activeError = validationError || error;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-blue-900 leading-relaxed">
        {copy.bannerLead}{' '}
        <span>
          {copy.bannerFallbackPrefix}{' '}
          <a
            href="mailto:contact@veranex.app"
            className="font-bold underline underline-offset-2 hover:text-blue-700"
          >
            contact@veranex.app
          </a>
          {copy.bannerFallbackSuffix}
        </span>
      </div>

      {activeError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 font-medium flex items-start gap-2.5"
        >
          <i className="fas fa-circle-exclamation mt-0.5 text-rose-600 shrink-0" aria-hidden="true"></i>
          <span>{activeError}</span>
        </div>
      )}

      {/* Honeypot field for bot filtering */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`contact-name-${locale}`} className="block text-xs font-bold text-slate-700 mb-1">
            {copy.nameLabel} <span className="text-rose-600">*</span>
          </label>
          <input
            id={`contact-name-${locale}`}
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder={copy.namePlaceholder}
            maxLength={60}
            required
            disabled={isSubmitting}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>

        <div>
          <label htmlFor={`contact-email-${locale}`} className="block text-xs font-bold text-slate-700 mb-1">
            {copy.emailLabel} <span className="text-rose-600">*</span>
          </label>
          <input
            id={`contact-email-${locale}`}
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder={copy.emailPlaceholder}
            maxLength={120}
            required
            disabled={isSubmitting}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>
      </div>

      <div>
        <label htmlFor={`contact-subject-${locale}`} className="block text-xs font-bold text-slate-700 mb-1">
          {copy.subjectLabel}{' '}
          <span className="text-slate-400 font-normal">({copy.subjectOptional})</span>
        </label>
        <input
          id={`contact-subject-${locale}`}
          type="text"
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value);
            if (validationError) setValidationError(null);
          }}
          placeholder={copy.subjectPlaceholder}
          maxLength={120}
          disabled={isSubmitting}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-slate-50 disabled:text-slate-400"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor={`contact-message-${locale}`} className="block text-xs font-bold text-slate-700">
            {copy.messageLabel} <span className="text-rose-600">*</span>
          </label>
          <span className="text-[11px] font-mono text-slate-400">{message.length} / 3000</span>
        </div>
        <textarea
          id={`contact-message-${locale}`}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (validationError) setValidationError(null);
          }}
          rows={5}
          placeholder={copy.messagePlaceholder}
          maxLength={3000}
          required
          disabled={isSubmitting}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-slate-50 disabled:text-slate-400"
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold rounded-xl text-sm transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
      >
        {isSubmitting && <i className="fas fa-spinner fa-spin" aria-hidden="true"></i>}
        <span>{isSubmitting ? copy.submittingButton : copy.submitButton}</span>
      </button>

      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>{copy.fallbackText}</span>
        <a
          href="mailto:contact@veranex.app"
          className="font-semibold text-blue-700 hover:underline inline-flex items-center gap-1"
        >
          <i className="fas fa-envelope text-[11px]" aria-hidden="true"></i>
          <span>{copy.fallbackLinkLabel}</span>
        </a>
      </div>
    </form>
  );
}
