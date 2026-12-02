import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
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
    <div className="login-container">
      <form className="login-form" onSubmit={handleSubmit}>
        <div className="login-form__topbar">
          <LanguageSwitcher variant="compact" />
        </div>
        <h1>{t("common.brandName")}</h1>
        <p>{t("auth.registerSubtitle")}</p>

        {error && <div className="error-message">{error}</div>}
        {success && (
          <div
            style={{
              color: "var(--color-success)",
              background: "var(--color-success-container)",
              padding: "10px 12px",
              borderRadius: "6px",
            }}
          >
            {success}
          </div>
        )}

        <label>{t("auth.fullName")}</label>
        <input
          type="text"
          name="fullName"
          placeholder={t("auth.fullNamePlaceholder")}
          value={formData.fullName}
          onChange={handleChange}
          required
        />

        <label>{t("auth.email")}</label>
        <input
          type="email"
          name="email"
          placeholder={t("auth.emailPlaceholder")}
          value={formData.email}
          onChange={handleChange}
          required
        />

        <label>{t("auth.phone")}</label>
        <input
          type="tel"
          name="phone"
          placeholder={t("auth.phonePlaceholder")}
          value={formData.phone}
          onChange={handleChange}
          required
        />

        <label>{t("auth.password")}</label>
        <input
          type="password"
          name="password"
          placeholder={t("auth.createPasswordPlaceholder")}
          value={formData.password}
          onChange={handleChange}
          minLength={8}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? t("auth.registering") : t("auth.registerButton")}
        </button>

        <p>
          {t("auth.haveAccount")} <Link to="/login">{t("auth.loginLink")}</Link>
        </p>
      </form>
    </div>
  );
}

export default Register;
