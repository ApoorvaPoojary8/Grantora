import { useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import GrantoraLogo from "../components/ui/GrantoraLogo";
import LanguageSwitcher from "../components/LanguageSwitcher";
import api from "../services/api";
import "../styles/Login.css";

function Register() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      await api.post("/auth/register", formData);

      setSuccess(t("auth.registerSuccess"));

      setTimeout(() => {
        navigate("/login");
      }, 1500);
    } catch (err) {
      setError(
        err.response?.data?.message || t("auth.registerError")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <aside className="auth-aside" aria-label="Grantora registration info">
        <Link className="auth-aside__brand" to="/">
          <GrantoraLogo size={36} theme="dark" />
        </Link>

        <div className="auth-aside__content">
          <span className="auth-aside__eyebrow">Beneficiary Registration</span>
          <h2>Discover schemes built for your needs.</h2>
          <p>
            Create your account once to explore available subsidies, check eligibility, upload supporting proofs, and track approvals transparently.
          </p>
          <ul className="auth-aside__points">
            <li>
              <CheckCircle2 size={17} aria-hidden="true" />
              Guided profile setup for eligibility checks
            </li>
            <li>
              <CheckCircle2 size={17} aria-hidden="true" />
              Save draft applications and upload documents securely
            </li>
            <li>
              <CheckCircle2 size={17} aria-hidden="true" />
              Real-time status updates and notifications
            </li>
          </ul>
        </div>

        <div className="auth-aside__footer">
          © {new Date().getFullYear()} Grantora
        </div>
      </aside>

      <div className="login-container">
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="login-form__topbar">
            <Link className="auth-back-link" to="/">
              <ArrowLeft size={14} aria-hidden="true" />
              Home
            </Link>
            <LanguageSwitcher variant="compact" />
          </div>

          <div className="login-form__mobile-brand">
            <GrantoraLogo size={32} />
          </div>

          <h1>{t("auth.registerButton")}</h1>
          <p className="login-form__subtitle">{t("auth.registerSubtitle")}</p>

          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="success-message" role="status">
              {success}
            </div>
          )}

          <label htmlFor="register-name">{t("auth.fullName")}</label>
          <input
            id="register-name"
            type="text"
            name="fullName"
            autoComplete="name"
            placeholder={t("auth.fullNamePlaceholder")}
            value={formData.fullName}
            onChange={handleChange}
            required
          />

          <label htmlFor="register-email">{t("auth.email")}</label>
          <input
            id="register-email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            value={formData.email}
            onChange={handleChange}
            required
          />

          <label htmlFor="register-phone">{t("auth.phone")}</label>
          <input
            id="register-phone"
            type="tel"
            name="phone"
            autoComplete="tel"
            placeholder={t("auth.phonePlaceholder")}
            value={formData.phone}
            onChange={handleChange}
            required
          />

          <label htmlFor="register-password">{t("auth.password")}</label>
          <div className="auth-password-field">
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="new-password"
              placeholder={t("auth.createPasswordPlaceholder")}
              value={formData.password}
              onChange={handleChange}
              minLength={8}
              required
            />
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <button type="submit" disabled={loading}>
            {loading ? t("auth.registering") : t("auth.registerButton")}
          </button>

          <p className="login-form__switch">
            {t("auth.haveAccount")} <Link to="/login">{t("auth.loginLink")}</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default Register;
