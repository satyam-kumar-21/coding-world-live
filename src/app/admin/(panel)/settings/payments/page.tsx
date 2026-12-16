"use client";

import { Check, Eye, EyeOff, LockKeyhole, Save } from "lucide-react";
import { useEffect, useState } from "react";

type Provider = "razorpay" | "stripe" | "paypal";
type PaymentMode = "test" | "live";
type ProviderStatus = { configured: boolean; identifier: string };
type Settings = {
  activeProvider: Provider | null;
  mode: PaymentMode;
  providers: Record<Provider, ProviderStatus>;
  encryptionReady: boolean;
};

const providerLabels: Record<Provider, string> = {
  razorpay: "Razorpay",
  stripe: "Stripe",
  paypal: "PayPal",
};

const credentialFields: Record<Provider, { key: string; label: string; secret: boolean }[]> = {
  razorpay: [
    { key: "keyId", label: "Key ID", secret: false },
    { key: "keySecret", label: "Key secret", secret: true },
    { key: "webhookSecret", label: "Webhook secret", secret: true },
  ],
  stripe: [
    { key: "publishableKey", label: "Publishable key", secret: false },
    { key: "secretKey", label: "Secret key", secret: true },
    { key: "webhookSecret", label: "Webhook signing secret", secret: true },
  ],
  paypal: [
    { key: "clientId", label: "Client ID", secret: false },
    { key: "clientSecret", label: "Client secret", secret: true },
    { key: "webhookId", label: "Webhook ID", secret: false },
  ],
};

export default function PaymentSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [provider, setProvider] = useState<Provider>("razorpay");
  const [mode, setMode] = useState<PaymentMode>("test");
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [visibleFields, setVisibleFields] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [origin, setOrigin] = useState("https://your-public-domain.example");

  useEffect(() => {
    const timer = window.setTimeout(() => setOrigin(window.location.origin), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch("/api/admin/settings/payments", { cache: "no-store" })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || "Could not load settings.");
          setSettings(result);
          setProvider(result.activeProvider ?? "razorpay");
          setMode(result.mode);
        })
        .catch((error: unknown) =>
          setMessage(error instanceof Error ? error.message : "Could not load settings."),
        );
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/settings/payments", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, mode, credentials }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not save credentials.");
      setSettings(result);
      setCredentials({});
      setMessage(`${providerLabels[provider]} is configured in ${mode} mode.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save settings.");
    } finally {
      setPending(false);
    }
  }

  const activeStatus = settings?.providers[provider];

  return (
    <div className="admin-page">
      <header className="admin-page-heading">
        <div><span className="admin-kicker">CHECKOUT</span><h1>Payment settings</h1><p>Connect and test a gateway before accepting course payments.</p></div>
        <span className={`admin-order-badge ${settings?.activeProvider ? "is-active" : "is-pending"}`}>
          {settings?.activeProvider ? `${providerLabels[settings.activeProvider]} active` : settings ? "No gateway active" : "Settings unavailable"}
        </span>
      </header>

      {message && <p className="admin-inline-error" role="status">{message}</p>}

      <div className="admin-settings-grid">
        <section className="admin-card admin-settings-card">
          <div className="admin-card-heading">
            <div><span className="admin-kicker">GATEWAY</span><h2>Choose provider</h2></div>
            <span className="admin-card-icon"><LockKeyhole size={18} /></span>
          </div>
          <div className="admin-provider-list">
            {(["razorpay", "stripe", "paypal"] as const).map((item) => (
              <button
                className={`admin-provider-option${provider === item ? " is-selected" : ""}`}
                key={item}
                onClick={() => {
                  setProvider(item);
                  setCredentials({});
                  setMessage("");
                }}
                type="button"
              >
                <span className={`admin-provider-logo is-${item}`}>{providerLabels[item].slice(0, 1)}</span>
                <span><strong>{providerLabels[item]}</strong><small>{settings?.providers[item].configured ? settings.providers[item].identifier : "Not configured"}</small></span>
                {settings?.activeProvider === item && <span className="admin-active-mark"><Check size={14} /> Active</span>}
              </button>
            ))}
          </div>
          <div className="admin-security-note">
            <LockKeyhole size={16} />
            <p>Credentials are encrypted before they are stored. Secret values are never sent back to this screen after saving.</p>
          </div>
          {settings && !settings.encryptionReady && (
            <p className="admin-inline-error">Set PAYMENT_CONFIG_ENCRYPTION_KEY in the server environment before saving gateway credentials.</p>
          )}
        </section>

        <section className="admin-card admin-settings-card">
          <div className="admin-card-heading">
            <div><span className="admin-kicker">CONNECTION</span><h2>{providerLabels[provider]} setup</h2></div>
          </div>
          <form className="admin-form admin-payment-form" onSubmit={save}>
            <label>
              Environment
              <select value={mode} onChange={(event) => setMode(event.target.value as PaymentMode)}>
                <option value="test">Test mode</option>
                <option value="live">Live mode</option>
              </select>
              <small>Test mode should be used for checkout and webhook verification before launch.</small>
            </label>
            {credentialFields[provider].map((field) => {
              const saved = Boolean(activeStatus?.configured);
              const visible = visibleFields.includes(field.key);
              return (
                <label key={field.key}>
                  {field.label}
                  <span className="admin-secret-input">
                    <input
                      autoComplete="off"
                      onChange={(event) =>
                        setCredentials((current) => ({ ...current, [field.key]: event.target.value }))
                      }
                      placeholder={saved ? "Saved — enter a new value to replace" : "Enter value"}
                      type={field.secret && !visible ? "password" : "text"}
                      value={credentials[field.key] ?? ""}
                    />
                    {field.secret && (
                      <button
                        aria-label={visible ? `Hide ${field.label}` : `Show ${field.label}`}
                        onClick={() => setVisibleFields((current) =>
                          visible ? current.filter((key) => key !== field.key) : [...current, field.key],
                        )}
                        type="button"
                      >
                        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    )}
                  </span>
                </label>
              );
            })}
            <p className="admin-field-hint">Leave an existing value blank to keep it. Use provider test credentials until your end-to-end checks pass.</p>
            <button className="admin-primary-button" disabled={pending || !settings?.encryptionReady} type="submit">
              <Save size={16} /> {pending ? "Saving securely…" : "Save and activate"}
            </button>
          </form>
        </section>
      </div>
      <section className="admin-card admin-webhook-card">
        <span className="admin-kicker">WEBHOOK SETUP</span>
        <h2>Configure payment notifications</h2>
        <p>Register the URL below and enable <strong>payment.captured</strong> for Razorpay, <strong>checkout.session.completed</strong> and <strong>checkout.session.async_payment_succeeded</strong> for Stripe, or <strong>PAYMENT.CAPTURE.COMPLETED</strong> for PayPal. Webhook signatures are verified before an order is marked paid.</p>
        <code>{origin}/api/payments/webhooks/{provider}</code>
      </section>
    </div>
  );
}
