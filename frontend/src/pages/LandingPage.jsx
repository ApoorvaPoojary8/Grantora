import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Eye,
  FileCheck2,
  FileSearch,
  FolderKanban,
  Globe2,
  Layers,
  LayoutDashboard,
  Search,
  ShieldCheck,
  Sparkles,
  UserPlus,
  UsersRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import PublicSchemeCatalog from "../components/PublicSchemeCatalog";
import { getSchemes } from "../services/schemeService";
import "../styles/PublicLanding.css";

const featureIcons = [
  FileSearch,
  BadgeCheck,
  FileCheck2,
  Activity,
  ShieldCheck,
  Globe2,
];

const stepIcons = [
  UserPlus,
  Search,
  CheckCircle2,
  FileCheck2,
  ClipboardCheck,
];

const whyIcons = [
  Globe2,
  Eye,
  Sparkles,
  FolderKanban,
];

const impactIcons = [
  Layers,
  Globe2,
  ShieldCheck,
  UsersRound,
];

const previewIcons = [
  FolderKanban,
  BadgeCheck,
  ClipboardCheck,
];

function LandingPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const [activeSchemeCount, setActiveSchemeCount] = useState(null);

  useEffect(() => {
    if (location.hash) {
      requestAnimationFrame(() => {
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "smooth" });
      });
    }
  }, [location.hash]);

  useEffect(() => {
    let active = true;
    getSchemes()
      .then((response) => {
        if (!active || !Array.isArray(response.data)) return;
        const count = response.data.filter((scheme) => scheme.status === "ACTIVE").length;
        setActiveSchemeCount(count);
      })
      .catch(() => {
        // Leave null so the Impact section shows benefit statements instead of fabricated numbers
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const targets = document.querySelectorAll(".lp-reveal");
    if (!targets.length) return;

    if (
      typeof window === "undefined" ||
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      targets.forEach((el) => el.classList.add("lp-reveal--visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("lp-reveal--visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const featureItems = t("public.features.items", { returnObjects: true }) || [];
  const stepItems = t("public.steps.items", { returnObjects: true }) || [];
  const aboutBenefits = t("public.about.benefits", { returnObjects: true }) || [];
  const aboutPreviewRows = t("public.about.previewRows", { returnObjects: true }) || [];
  const whyItems = t("public.why.items", { returnObjects: true }) || [];
  const impactCards = t("public.impact.cards", { returnObjects: true }) || [];
  const faqItems = t("public.faq.items", { returnObjects: true }) || [];

  return (
    <main className="public-landing lp-redesign">
      {/* HERO SECTION (kept unchanged) */}
      <section className="public-hero" id="home">
        <div className="public-container public-hero__inner">
          <div className="public-hero__copy">
            <span className="public-eyebrow">
              <span className="public-eyebrow__dot" aria-hidden="true" />
              {t("public.hero.eyebrow")}
            </span>
            <h1>
              {t("public.hero.titlePrefix")}{" "}
              <span>{t("public.hero.titleHighlight")}</span>
            </h1>
            <p className="public-hero__lead">{t("public.hero.subtitle")}</p>
            <div className="public-hero__actions">
              <Link className="public-button public-button--primary" to="/schemes">
                {t("public.hero.exploreSchemes")}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link className="public-button public-button--outline" to="/register">
                {t("public.hero.getStarted")}
              </Link>
            </div>
            <div className="public-hero__trust">
              <span>
                <Check size={15} aria-hidden="true" />
                {t("public.hero.trustOne")}
              </span>
              <span>
                <Check size={15} aria-hidden="true" />
                {t("public.hero.trustTwo")}
              </span>
              <span>
                <Check size={15} aria-hidden="true" />
                {t("public.hero.trustThree")}
              </span>
            </div>
          </div>

          <div className="public-hero__visual" aria-label={t("public.hero.visualAria")}>
            <div className="public-hero-media">
              <div className="public-hero-media__frame">
                <img
                  className="public-hero-photo"
                  src="/images/Hopeful%20Community%20at%20the%20Government%20Centre%20(1).png"
                  alt="Three Indian citizens — a student holding books, a farmer, and an elderly woman — looking ahead outside a civic building"
                  loading="eager"
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURES SECTION (White bg, blue accents) */}
      <section className="lp-section lp-section--white" id="features">
        <div className="public-container">
          <div className="lp-heading lp-heading--center lp-reveal">
            <span className="lp-eyebrow">{t("public.features.eyebrow")}</span>
            <h2>{t("public.features.title")}</h2>
            <p>{t("public.features.subtitle")}</p>
          </div>
          <div className="lp-features-grid">
            {featureItems.map((item, idx) => {
              const Icon = featureIcons[idx] || FileSearch;
              const isTinted = idx % 2 === 1;
              return (
                <article
                  className={`lp-feature-card lp-reveal${isTinted ? " lp-feature-card--tinted" : ""}`}
                  style={{ transitionDelay: `${(idx % 3) * 60}ms` }}
                  key={idx}
                >
                  <div className="lp-feature-card__top">
                    <span className="lp-feature-card__icon" aria-hidden="true">
                      <Icon size={22} strokeWidth={1.9} />
                    </span>
                    <span className="lp-feature-card__index">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. HOW GRANTORA WORKS (Light-blue bg, connected 5-step timeline) */}
      <section className="lp-section lp-section--light-blue" id="how-it-works">
        <div className="public-container">
          <div className="lp-heading lp-heading--center lp-reveal">
            <span className="lp-eyebrow">{t("public.steps.eyebrow")}</span>
            <h2>{t("public.steps.title")}</h2>
            <p>{t("public.steps.subtitle")}</p>
          </div>

          <div className="lp-timeline">
            <div className="lp-timeline__line" aria-hidden="true" />
            {stepItems.map((item, index) => {
              const Icon = stepIcons[index] || Search;
              const num = String(index + 1).padStart(2, "0");
              return (
                <article
                  className="lp-timeline-step lp-reveal"
                  style={{ transitionDelay: `${index * 70}ms` }}
                  key={num}
                >
                  <div className="lp-timeline-step__marker">
                    <span className="lp-timeline-step__circle">{num}</span>
                  </div>
                  <div className="lp-timeline-step__card">
                    <span className="lp-timeline-step__icon" aria-hidden="true">
                      <Icon size={18} strokeWidth={1.95} />
                    </span>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* LIVE SCHEMES DIRECTORY (White bg) */}
      <section className="lp-section lp-section--white" id="schemes">
        <div className="public-container">
          <div className="lp-heading lp-heading--split lp-reveal">
            <div>
              <span className="lp-eyebrow">{t("public.schemesSection.eyebrow")}</span>
              <h2>{t("public.schemesSection.title")}</h2>
              <p>{t("public.schemesSection.subtitle")}</p>
            </div>
            <Link className="lp-text-link" to="/schemes">
              {t("public.schemesSection.exploreAll")}
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="lp-reveal">
            <PublicSchemeCatalog limit={3} />
          </div>
        </div>
      </section>

      {/* 4. ABOUT GRANTORA (Light-blue bg + decorative blue shapes + visual preview) */}
      <section className="lp-section lp-section--light-blue lp-about-section" id="about">
        <div className="lp-about-shape lp-about-shape--one" aria-hidden="true" />
        <div className="lp-about-shape lp-about-shape--two" aria-hidden="true" />
        <div className="public-container lp-about-grid">
          <div className="lp-about-copy lp-reveal">
            <span className="lp-eyebrow">{t("public.about.eyebrow")}</span>
            <h2>{t("public.about.title")}</h2>
            <p className="lp-about-copy__lead">{t("public.about.subtitle")}</p>
            <ul className="lp-about-benefits">
              {aboutBenefits.map((benefit, idx) => (
                <li key={idx}>
                  <span className="lp-about-benefits__icon" aria-hidden="true">
                    <CheckCircle2 size={17} />
                  </span>
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
            <div className="lp-about-actions">
              <Link className="public-button public-button--primary lp-btn-blue" to="/register">
                {t("public.cta.primaryButton")}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="public-button lp-btn-soft" to="/schemes">
                {t("public.cta.button")}
              </Link>
            </div>
          </div>

          <div className="lp-about-visual lp-reveal" style={{ transitionDelay: "100ms" }}>
            <div className="lp-preview-card">
              <div className="lp-preview-card__chrome">
                <div className="lp-preview-card__dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <span className="lp-preview-card__label">
                  {t("public.about.previewLabel")}
                </span>
              </div>

              <div className="lp-preview-card__body">
                <div className="lp-preview-card__head">
                  <div className="lp-preview-card__brand">
                    <span className="lp-preview-card__brand-icon" aria-hidden="true">
                      <LayoutDashboard size={18} />
                    </span>
                    <div>
                      <strong>{t("public.about.previewTitle")}</strong>
                      <small>{t("public.about.previewFooter")}</small>
                    </div>
                  </div>
                  <span className="lp-preview-card__badge">
                    {t("public.about.previewTag")}
                  </span>
                </div>

                <div className="lp-preview-card__rows">
                  {aboutPreviewRows.map((row, idx) => {
                    const Icon = previewIcons[idx] || FolderKanban;
                    return (
                      <div className="lp-preview-row" key={idx}>
                        <span className="lp-preview-row__icon" aria-hidden="true">
                          <Icon size={17} />
                        </span>
                        <div className="lp-preview-row__text">
                          <strong>{row.title}</strong>
                          <span>{row.meta}</span>
                        </div>
                        <ArrowRight size={15} className="lp-preview-row__arrow" aria-hidden="true" />
                      </div>
                    );
                  })}
                </div>

                <div className="lp-preview-card__bar" aria-hidden="true">
                  <div className="lp-preview-card__bar-labels">
                    <span>Register</span>
                    <span>Verify</span>
                    <span>Approve</span>
                  </div>
                  <div className="lp-preview-card__bar-track">
                    <span className="lp-preview-card__bar-fill" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. WHY CHOOSE GRANTORA (Alternating blue & white cards) */}
      <section className="lp-section lp-section--white" id="why-grantora">
        <div className="public-container">
          <div className="lp-heading lp-heading--center lp-reveal">
            <span className="lp-eyebrow">{t("public.why.eyebrow")}</span>
            <h2>{t("public.why.title")}</h2>
            <p>{t("public.why.subtitle")}</p>
          </div>
          <div className="lp-why-grid">
            {whyItems.map((item, idx) => {
              const Icon = whyIcons[idx] || ShieldCheck;
              const isBlue = idx === 0 || idx === 3;
              return (
                <article
                  className={`lp-why-card lp-reveal${isBlue ? " lp-why-card--blue" : " lp-why-card--white"}`}
                  style={{ transitionDelay: `${idx * 65}ms` }}
                  key={idx}
                >
                  <span className="lp-why-card__icon" aria-hidden="true">
                    <Icon size={22} strokeWidth={1.9} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. IMPACT SECTION (Full-width deep-blue #142B5E, real data only or benefit statements) */}
      <section className="lp-section lp-section--navy" id="impact">
        <div className="public-container">
          <div className="lp-heading lp-heading--center lp-heading--light lp-reveal">
            <span className="lp-eyebrow lp-eyebrow--light">{t("public.impact.eyebrow")}</span>
            <h2>{t("public.impact.title")}</h2>
            <p>{t("public.impact.subtitle")}</p>
          </div>

          <div className="lp-impact-grid">
            {impactCards.map((card, idx) => {
              const Icon = impactIcons[idx] || ShieldCheck;
              const showLiveSchemes = idx === 0 && activeSchemeCount !== null && activeSchemeCount > 0;
              return (
                <article
                  className="lp-impact-card lp-reveal"
                  style={{ transitionDelay: `${idx * 65}ms` }}
                  key={idx}
                >
                  <span className="lp-impact-card__icon" aria-hidden="true">
                    <Icon size={21} strokeWidth={1.9} />
                  </span>
                  {showLiveSchemes ? (
                    <>
                      <div className="lp-impact-card__metric">{activeSchemeCount}</div>
                      <h3>{t("public.impact.activeSchemesLabel")}</h3>
                      <p>{t("public.impact.activeSchemesCopy")}</p>
                    </>
                  ) : (
                    <>
                      <h3>{card.title}</h3>
                      <p>{card.description}</p>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. FAQ SECTION (Light-blue bg, white accordion cards, blue headings & icons) */}
      <section className="lp-section lp-section--light-blue" id="faq">
        <div className="public-container lp-faq">
          <div className="lp-heading lp-reveal">
            <span className="lp-eyebrow">{t("public.faq.eyebrow")}</span>
            <h2>{t("public.faq.title")}</h2>
            <p>{t("public.faq.subtitle")}</p>
          </div>
          <div className="lp-faq-list lp-reveal" style={{ transitionDelay: "70ms" }}>
            {faqItems.map(({ question, answer }, idx) => (
              <details className="lp-faq-item" key={idx}>
                <summary>
                  <span className="lp-faq-item__question">{question}</span>
                  <span className="lp-faq-item__chevron" aria-hidden="true">
                    <ChevronDown size={18} />
                  </span>
                </summary>
                <div className="lp-faq-item__body">
                  <p>{answer}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FINAL CTA SECTION (Blue gradient banner) */}
      <section className="lp-cta" aria-labelledby="public-cta-heading">
        <div className="lp-cta__shape" aria-hidden="true" />
        <div className="public-container lp-cta__inner lp-reveal">
          <div className="lp-cta__copy">
            <span className="lp-eyebrow lp-eyebrow--light">{t("public.cta.eyebrow")}</span>
            <h2 id="public-cta-heading">{t("public.cta.title")}</h2>
            <p>{t("public.cta.subtitle")}</p>
          </div>
          <div className="lp-cta__actions">
            <Link className="public-button lp-cta__btn-white" to="/register">
              {t("public.cta.primaryButton")}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link className="public-button lp-cta__btn-outline" to="/schemes">
              {t("public.cta.button")}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

export default LandingPage;
