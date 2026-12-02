import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, Link } from "react-router-dom";
import LanguageSwitcher from "../components/LanguageSwitcher";
import api from "../services/api";
import "../styles/Login.css";

function Login() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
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
    setLoading(true);

    try {
      const response = await api.post("/auth/login", formData);
      const user = response.data;

      localStorage.setItem("token", user.token);
      localStorage.setItem("userId", user.userId);
      localStorage.setItem("fullName", user.fullName);
      localStorage.setItem("email", user.email);
      localStorage.setItem("role", user.role);

      switch (user.role) {
        case "ADMIN":
          navigate("/admin-dashboard");
          break;
        case "OFFICER":
          navigate("/officer-dashboard");
          break;
        case "BENEFICIARY":
          navigate("/beneficiary-dashboard");
          break;
        default:
          setError(t("auth.unknownRole"));
      }
    } catch (err) {
      setError(
        err.response?.data?.message || t("auth.invalidCredentials")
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
        <p>{t("auth.loginSubtitle")}</p>

        {error && <div className="error-message">{error}</div>}

        <label>{t("auth.email")}</label>
        <input
          type="email"
          name="email"
          placeholder={t("auth.emailPlaceholder")}
          value={formData.email}
          onChange={handleChange}
          required
        />

        <label>{t("auth.password")}</label>
        <input
          type="password"
          name="password"
          placeholder={t("auth.passwordPlaceholder")}
          value={formData.password}
          onChange={handleChange}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? t("auth.loggingIn") : t("auth.loginButton")}
        </button>

        <p>
          {t("auth.noAccount")} <Link to="/register">{t("auth.registerLink")}</Link>
        </p>
      </form>
    </div>
  );
}

export default Login;
