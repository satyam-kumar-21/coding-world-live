"use client";

import { useState, type FormEvent } from "react";

type ContactFields = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

const emptyFields: ContactFields = { name: "", email: "", subject: "", message: "" };

export function ContactForm() {
  const [fields, setFields] = useState(emptyFields);
  const [errors, setErrors] = useState<Partial<ContactFields>>({});
  const [submitted, setSubmitted] = useState(false);

  function update(field: keyof ContactFields, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitted(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Partial<ContactFields> = {};
    if (!fields.name.trim()) nextErrors.name = "Please enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) nextErrors.email = "Enter a valid email address.";
    if (!fields.subject.trim()) nextErrors.subject = "Please add a subject.";
    if (fields.message.trim().length < 10) nextErrors.message = "Please write at least 10 characters.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setSubmitted(true);
  }

  return (
    <div className="contact-form-wrap">
      <div className="form-demo-note">
        <span className="demo-dot" />
        <p>This is a frontend demo. Your message will not be sent or stored.</p>
      </div>
      <form className="contact-form" onSubmit={handleSubmit} noValidate>
        <div className="form-row">
          <label>
            <span>Your name</span>
            <input autoComplete="name" value={fields.name} onChange={(e) => update("name", e.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined} />
            {errors.name && <span className="field-error" id="name-error">{errors.name}</span>}
          </label>
          <label>
            <span>Email address</span>
            <input type="email" autoComplete="email" value={fields.email} onChange={(e) => update("email", e.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
            {errors.email && <span className="field-error" id="email-error">{errors.email}</span>}
          </label>
        </div>
        <label>
          <span>Subject</span>
          <input value={fields.subject} onChange={(e) => update("subject", e.target.value)} aria-invalid={Boolean(errors.subject)} aria-describedby={errors.subject ? "subject-error" : undefined} />
          {errors.subject && <span className="field-error" id="subject-error">{errors.subject}</span>}
        </label>
        <label>
          <span>What’s on your mind?</span>
          <textarea rows={5} value={fields.message} onChange={(e) => update("message", e.target.value)} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "message-error" : undefined} />
          {errors.message && <span className="field-error" id="message-error">{errors.message}</span>}
        </label>
        <button className="button" type="submit">Review message <span aria-hidden="true">↗</span></button>
        <div className="form-status" role="status" aria-live="polite">
          {submitted && "Demo complete: your message passed validation, but no message was sent."}
        </div>
      </form>
    </div>
  );
}
