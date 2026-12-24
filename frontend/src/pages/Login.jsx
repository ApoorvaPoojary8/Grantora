import { useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate, Link } from "react-router-dom";
import GrantoraLogo from "../components/ui/GrantoraLogo";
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
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="auth-shell">
      <aside className="auth-aside" aria-label="Grantora platform overview">
        <Link className="auth-aside__brand" to="/">
          <GrantoraLogo size={36} theme="dark" />
        </Link>

        <div className="auth-aside__content">
          <span className="auth-aside__eyebrow">Digital Subsidy &amp; Grant Platform</span>
          <h2>The right support. The right opportunity. One platform.</h2>
          <p>
            Sign in to access your role-based workspace, manage applications, check eligibility criteria, or review verification queues.
          </p>
          <ul className="auth-aside__points">
            <li>
              <CheckCircle2 size={17} aria-hidden="true" />
              Role-based access for beneficiaries, officers, and administrators
            </li>
            <li>
              <CheckCircle2 size={17} aria-hidden="true" />
              Clear eligibility assessment and document submission
            </li>
            <li>
              <CheckCircle2 size={17} aria-hidden="true" />
              Transparent status tracking and multi-language interface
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

          <h1>{t("auth.loginButton")}</h1>
          <p className="login-form__subtitle">{t("auth.loginSubtitle")}</p>

          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}

          <label htmlFor="login-email">{t("auth.email")}</label>
          <input
            id="login-email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            value={formData.email}
            onChange={handleChange}
            required
          />

          <label htmlFor="login-password">{t("auth.password")}</label>
          <div className="auth-password-field">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder={t("auth.passwordPlaceholder")}
              value={formData.password}
              onChange={handleChange}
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
            {loading ? t("auth.loggingIn") : t("auth.loginButton")}
          </button>

          <p className="login-form__switch">
            {t("auth.noAccount")} <Link to="/register">{t("auth.registerLink")}</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default Login;
