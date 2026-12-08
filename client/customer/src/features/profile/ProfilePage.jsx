import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, UserRound } from "lucide-react";
import StorefrontLayout from "../../components/StorefrontLayout.jsx";
import CustomerAccountNavigation from "../../components/CustomerAccountNavigation.jsx";
import LoadingIndicator from "../../components/LoadingIndicator.jsx";
import { useAuth } from "../../hooks/useAuth.jsx";
import { api } from "../../services/apiClient.js";

const EMPTY_PROFILE = { name: "", email: "", phone: "", address: "" };

export default function ProfilePage() {
  const { user, loading: authLoading, updateUserName } = useAuth();
  const userId = user?.id;
  const userEmail = user?.email;
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [notice, setNotice] = useState("");

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setLoadError("");
    try {
      const response = await api.get("/my/profile");
      setProfile({
        name: response.data.name || "",
        email: response.data.email || userEmail || "",
        phone: response.data.phone || "",
        address: response.data.address || "",
      });
    } catch (err) {
      setLoadError(err.message || "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, [userEmail, userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (authLoading) {
    return <main className="customer-account-page" role="status"><LoadingIndicator>Checking your account…</LoadingIndicator></main>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: "/profile" }} />;

  function handleChange(event) {
    const { name, value } = event.target;
    setProfile((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: "" }));
    setSaveError("");
    setNotice("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving || loading || loadError) return;

    const nextErrors = {};
    const name = profile.name.trim();
    const phone = profile.phone.trim();
    const address = profile.address.trim();
    if (name.length < 2 || name.length > 100) {
      nextErrors.name = "Enter a name between 2 and 100 characters.";
    }
    if (phone.length < 7 || phone.length > 30) {
      nextErrors.phone = "Enter a phone number between 7 and 30 characters.";
    }
    if (address.length > 500) {
      nextErrors.address = "Delivery address must be 500 characters or fewer.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    setSaveError("");
    setNotice("");
    try {
      const response = await api.put("/my/profile", { name, phone, address });
      setProfile((current) => ({
        ...current,
        name: response.data.name || name,
        email: response.data.email || current.email,
        phone: response.data.phone || phone,
        address: response.data.address || address,
      }));
      updateUserName(response.data.name || name);
      setNotice("Your profile has been saved.");
    } catch (err) {
      setSaveError(err.message || "Could not save your profile. Your changes are still here.");
    } finally {
      setSaving(false);
    }
  }

  const displayName = profile.name || user.name || "Your account";
  const initial = displayName.trim().charAt(0).toUpperCase() || "V";

  return (
    <StorefrontLayout>
      <main className="customer-account-page">
        <div className="customer-account-inner">
          <CustomerAccountNavigation />
          <header className="customer-account-heading">
            <p className="eyebrow">YOUR VÉLORA ACCOUNT</p>
            <h1>Your <em>profile.</em></h1>
            <p>Keep your contact and delivery details ready for your next order.</p>
          </header>

          {loading ? (
            <p className="customer-account-loading" role="status">
              <LoadingIndicator>Loading your profile…</LoadingIndicator>
            </p>
          ) : loadError ? (
            <section className="customer-account-panel customer-account-recovery" aria-labelledby="profile-load-error-title">
              <p className="customer-account-message is-error" role="alert">{loadError}</p>
              <h2 id="profile-load-error-title">Your profile could not be loaded.</h2>
              <p>Try again to retrieve your saved account details.</p>
              <button className="button button-dark" type="button" onClick={loadProfile}>Try again</button>
            </section>
          ) : (
            <div className="customer-profile-layout">
              <aside className="customer-profile-identity" aria-label="Your account">
                <span className="customer-profile-avatar" aria-hidden="true">{initial}</span>
                <p className="eyebrow">VÉLORA CLIENT</p>
                <h2>{displayName}</h2>
                <p className="customer-profile-email">{profile.email || user.email}</p>
                <nav className="customer-profile-shortcuts" aria-label="Profile shortcuts">
                  <Link to="/orders">View your orders <ArrowRight size={14} aria-hidden="true" /></Link>
                  <a href="#delivery-address">Delivery address <ArrowRight size={14} aria-hidden="true" /></a>
                </nav>
                <UserRound className="customer-profile-watermark" size={82} strokeWidth={0.7} aria-hidden="true" />
              </aside>

              <section className="customer-account-panel customer-profile-form-panel" aria-labelledby="profile-details-title">
                <div className="customer-account-panel-heading">
                  <div>
                    <p className="eyebrow">ACCOUNT DETAILS</p>
                    <h2 id="profile-details-title">Personal information</h2>
                  </div>
                </div>

                {saveError && <p className="customer-account-message is-error" role="alert">{saveError}</p>}
                {notice && <p className="customer-account-message is-success" role="status"><CheckCircle2 size={15} aria-hidden="true" />{notice}</p>}

                <form className="customer-account-form" onSubmit={handleSubmit} noValidate>
                  <div className="customer-account-field">
                    <label htmlFor="profile-name">Full name</label>
                    <input
                      id="profile-name"
                      name="name"
                      value={profile.name}
                      onChange={handleChange}
                      autoComplete="name"
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? "profile-name-error" : undefined}
                      required
                    />
                    {fieldErrors.name && <small className="customer-field-error" id="profile-name-error">{fieldErrors.name}</small>}
                  </div>
                  <div className="customer-account-field">
                    <label htmlFor="profile-email">Email address</label>
                    <input id="profile-email" type="email" value={profile.email} readOnly aria-describedby="profile-email-note" />
                    <small id="profile-email-note">Your sign-in email cannot be changed here.</small>
                  </div>
                  <div className="customer-account-field">
                    <label htmlFor="profile-phone">Phone number</label>
                    <input
                      id="profile-phone"
                      name="phone"
                      type="tel"
                      value={profile.phone}
                      onChange={handleChange}
                      autoComplete="tel"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? "profile-phone-error" : "profile-phone-note"}
                      required
                    />
                    {fieldErrors.phone ? (
                      <small className="customer-field-error" id="profile-phone-error">{fieldErrors.phone}</small>
                    ) : (
                      <small id="profile-phone-note">Use 7–30 characters, including your country code if needed.</small>
                    )}
                  </div>
                  <div className="customer-account-field customer-account-field-wide" id="delivery-address">
                    <label htmlFor="profile-address">Delivery address</label>
                    <textarea
                      id="profile-address"
                      name="address"
                      value={profile.address}
                      onChange={handleChange}
                      maxLength="500"
                      rows="4"
                      autoComplete="street-address"
                      aria-invalid={Boolean(fieldErrors.address)}
                      aria-describedby={fieldErrors.address ? "profile-address-error" : "profile-address-count"}
                    />
                    {fieldErrors.address ? (
                      <small className="customer-field-error" id="profile-address-error">{fieldErrors.address}</small>
                    ) : (
                      <small id="profile-address-count">{profile.address.length}/500 characters</small>
                    )}
                  </div>
                  <div className="customer-account-form-actions">
                    <button className="button button-dark" type="submit" disabled={saving}>
                      {saving ? "Saving…" : "Save changes"}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
        </div>
      </main>
    </StorefrontLayout>
  );
}
