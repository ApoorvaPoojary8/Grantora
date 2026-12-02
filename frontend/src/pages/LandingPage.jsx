import { useEffect } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BellRing,
  BookOpenCheck,
  Check,
  CircleHelp,
  ClipboardCheck,
  FileCheck2,
  FileSearch,
  LockKeyhole,
  Search,
  ShieldCheck,
  UserRoundCheck,
  UsersRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import PublicSchemeCatalog from "../components/PublicSchemeCatalog";
import "../styles/PublicLanding.css";

const featureIcons = [
  FileSearch,
  BadgeCheck,
  ClipboardCheck,
  BellRing,
  ShieldCheck,
  LockKeyhole,
];

const stepMeta = [
  { number: "01", icon: UserRoundCheck },
  { number: "02", icon: Search },
  { number: "03", icon: FileCheck2 },
  { number: "04", icon: BookOpenCheck },
];

function LandingPage() {
  const { t } = useTranslation();
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      requestAnimationFrame(() => {
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
      });
    }
  }, [location.hash]);

  const featureItems = t("public.features.items", { returnObjects: true }) || [];
  const stepItems = t("public.steps.items", { returnObjects: true }) || [];
  const faqItems = t("public.faq.items", { returnObjects: true }) || [];

  return (
    <main className="public-landing">
      <section className="public-hero" id="home">
        <div className="public-hero__glow" aria-hidden="true" />
        <div className="public-container public-hero__inner">
          <div className="public-hero__copy">
            <span className="public-eyebrow">
              <span className="public-eyebrow__dot" />
              {t("public.hero.eyebrow")}
            </span>
            <h1>
              {t("public.hero.titlePrefix")}{" "}
              <span>{t("public.hero.titleHighlight")}</span>
            </h1>
            <p>{t("public.hero.subtitle")}</p>
            <div className="public-hero__actions">
              <Link
                className="public-button public-button--primary"
                to="/schemes"
              >
                {t("public.hero.exploreSchemes")} <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link
                className="public-button public-button--outline"
                to="/register"
              >
                {t("public.hero.getStarted")}
              </Link>
            </div>
            <div className="public-hero__trust">
              <span><Check size={15} aria-hidden="true" /> {t("public.hero.trustOne")}</span>
              <span><Check size={15} aria-hidden="true" /> {t("public.hero.trustTwo")}</span>
            </div>
          </div>

          <div className="public-hero__visual" aria-label={t("public.hero.previewAria")}>
            <div className="public-preview">
              <div className="public-preview__topbar">
                <div className="public-preview__brand">
                  <span className="public-preview__brand-mark">G</span>
                  <span>{t("common.brandName")} <small>{t("public.hero.previewSpace")}</small></span>
                </div>
                <span className="public-preview__avatar">B</span>
              </div>
              <div className="public-preview__body">
                <div className="public-preview__heading">
                  <div>
                    <span className="public-preview__label">{t("public.hero.previewLabel")}</span>
                    <h2>{t("public.hero.previewTitle")}</h2>
                  </div>
                  <span className="public-preview__badge">
                    <ShieldCheck size={14} aria-hidden="true" /> {t("public.hero.secure")}
                  </span>
                </div>
                <div className="public-preview__journey">
                  <div className="public-preview__journey-step public-preview__journey-step--current">
                    <span className="public-preview__step-icon"><Search size={17} /></span>
                    <span><strong>{t("public.hero.step1Title")}</strong><small>{t("public.hero.step1Copy")}</small></span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                  <div className="public-preview__journey-step">
                    <span className="public-preview__step-icon"><BadgeCheck size={17} /></span>
                    <span><strong>{t("public.hero.step2Title")}</strong><small>{t("public.hero.step2Copy")}</small></span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                  <div className="public-preview__journey-step">
                    <span className="public-preview__step-icon"><FileCheck2 size={17} /></span>
                    <span><strong>{t("public.hero.step3Title")}</strong><small>{t("public.hero.step3Copy")}</small></span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                  <div className="public-preview__journey-step">
                    <span className="public-preview__step-icon"><BookOpenCheck size={17} /></span>
                    <span><strong>{t("public.hero.step4Title")}</strong><small>{t("public.hero.step4Copy")}</small></span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                </div>
                <div className="public-preview__note">
                  <span className="public-preview__note-icon"><ShieldCheck size={16} /></span>
                  <span>{t("public.hero.previewNote")}</span>
                </div>
              </div>
            </div>
            <div className="public-hero__floating public-hero__floating--one">
              <span className="public-hero__floating-icon"><BadgeCheck size={17} /></span>
              <span><strong>{t("public.hero.float1Title")}</strong><small>{t("public.hero.float1Copy")}</small></span>
            </div>
            <div className="public-hero__floating public-hero__floating--two">
              <span className="public-hero__floating-icon public-hero__floating-icon--green"><LockKeyhole size={17} /></span>
              <span><strong>{t("public.hero.float2Title")}</strong><small>{t("public.hero.float2Copy")}</small></span>
            </div>
          </div>
        </div>
        <a className="public-hero__scroll" href="#features">
          {t("public.hero.scrollDown")} <ArrowDown size={15} aria-hidden="true" />
        </a>
      </section>

      <section className="public-section public-section--white" id="features">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">{t("public.features.eyebrow")}</span>
            <h2>{t("public.features.title")}</h2>
            <p>{t("public.features.subtitle")}</p>
          </div>
          <div className="public-feature-grid">
            {featureItems.map((item, idx) => {
              const Icon = featureIcons[idx] || FileSearch;
              return (
                <article className="public-feature-card" key={idx}>
                  <span className="public-feature-card__icon">
                    <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="public-section public-section--tint" id="how-it-works">
        <div className="public-container">
          <div className="public-section-heading">
            <span className="public-eyebrow">{t("public.steps.eyebrow")}</span>
            <h2>{t("public.steps.title")}</h2>
            <p>{t("public.steps.subtitle")}</p>
          </div>
          <div className="public-steps">
            {stepItems.map((item, index) => {
              const meta = stepMeta[index] || stepMeta[0];
              const Icon = meta.icon;
              return (
                <article className="public-step" key={meta.number}>
                  <div className="public-step__top">
                    <span className="public-step__icon"><Icon size={21} aria-hidden="true" /></span>
                    <span className="public-step__number">{meta.number}</span>
                  </div>
                  {index < stepItems.length - 1 && <span className="public-step__connector" aria-hidden="true" />}
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="public-section public-section--white" id="schemes">
        <div className="public-container">
          <div className="public-section-heading public-section-heading--split">
            <div>
              <span className="public-eyebrow">{t("public.schemesSection.eyebrow")}</span>
              <h2>{t("public.schemesSection.title")}</h2>
              <p>{t("public.schemesSection.subtitle")}</p>
            </div>
            <Link className="public-text-link" to="/schemes">
              {t("public.schemesSection.exploreAll")} <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <PublicSchemeCatalog limit={3} />
        </div>
      </section>

      <section className="public-section public-section--navy" id="about">
        <div className="public-container">
          <div className="public-section-heading public-section-heading--light">
            <span className="public-eyebrow">{t("public.about.eyebrow")}</span>
            <h2>{t("public.about.title")}</h2>
            <p>{t("public.about.subtitle")}</p>
          </div>
          <div className="public-benefits">
            <article className="public-benefit-card">
              <span className="public-benefit-card__icon"><UsersRound size={20} /></span>
              <span className="public-benefit-card__label">{t("public.about.beneficiariesLabel")}</span>
              <h3>{t("public.about.beneficiariesTitle")}</h3>
              <p>{t("public.about.beneficiariesCopy")}</p>
              <Link to="/register">{t("public.about.beneficiariesLink")} <ArrowRight size={15} /></Link>
            </article>
            <article className="public-benefit-card">
              <span className="public-benefit-card__icon"><BadgeCheck size={20} /></span>
              <span className="public-benefit-card__label">{t("public.about.adminsLabel")}</span>
              <h3>{t("public.about.adminsTitle")}</h3>
              <p>{t("public.about.adminsCopy")}</p>
              <span className="public-benefit-card__footnote">{t("public.about.adminsFootnote")}</span>
            </article>
            <article className="public-benefit-card">
              <span className="public-benefit-card__icon"><ClipboardCheck size={20} /></span>
              <span className="public-benefit-card__label">{t("public.about.officersLabel")}</span>
              <h3>{t("public.about.officersTitle")}</h3>
              <p>{t("public.about.officersCopy")}</p>
              <span className="public-benefit-card__footnote">{t("public.about.officersFootnote")}</span>
            </article>
          </div>
        </div>
      </section>

      <section className="public-section public-section--white" id="faq">
        <div className="public-container public-faq">
          <div className="public-faq__intro">
            <span className="public-eyebrow">{t("public.faq.eyebrow")}</span>
            <h2>{t("public.faq.title")}</h2>
            <p>{t("public.faq.subtitle")}</p>
            <CircleHelp size={42} strokeWidth={1.3} aria-hidden="true" />
          </div>
          <div className="public-faq__list">
            {faqItems.map(({ question, answer }, idx) => (
              <details className="public-faq__item" key={idx}>
                <summary>{question}<span aria-hidden="true">+</span></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="public-cta" aria-labelledby="public-cta-heading">
        <div className="public-container public-cta__inner">
          <div>
            <span className="public-eyebrow">{t("public.cta.eyebrow")}</span>
            <h2 id="public-cta-heading">{t("public.cta.title")}</h2>
            <p>{t("public.cta.subtitle")}</p>
          </div>
          <Link className="public-button public-button--light" to="/register">
            {t("public.cta.button")} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}

export default LandingPage;
