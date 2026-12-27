import {
  ArrowDownLeft,
  ArrowLeft,
  Bell,
  ChevronRight,
  Copy,
  MoreHorizontal,
  ArrowUpRight,
  Check,
  ChevronDown,
  Globe2,
  Infinity as InfinityIcon,
  Menu,
  ShieldCheck,
  Smartphone,
  Ticket,
  Wallet,
  Wifi,
  Zap,
} from "lucide-react";
import type { Plan } from "./core.js";
import { money } from "./core.js";

const features = [
  {
    id: "wallet",
    tab: "Your Eshiet Wallet",
    eyebrow: "FUND ONCE · CONNECT WHEN YOU CHOOSE",
    title: "One wallet that keeps you connected",
    description:
      "Fund your wallet, buy unlimited data and claim your device coupon. Daily, weekly or monthly — all your connections in one place.",
    action: "Create an account",
    href: "/register",
  },
  {
    id: "plans",
    tab: "Unlimited Data Plans",
    eyebrow: "YOUR DAY · YOUR WEEK · YOUR MONTH",
    title: "Unlimited data that fits your life",
    description:
      "Choose Daily, Weekly or Monthly. Pay from your Eshiet wallet and receive your device coupons once payment is verified. Your plan, on your schedule.",
    action: "Explore our plans",
    href: "#plans",
  },
  {
    id: "coupons",
    tab: "Simple Device Coupons",
    eyebrow: "YOUR COUPON · YOUR DEVICE · YOUR CONNECTION",
    title: "A little code. A world of connection.",
    description:
      "Daily comes with one device coupon. Weekly and Monthly give you two. Claim on the device you want to connect, or give the second coupon to someone you choose.",
    action: "See how it works",
    href: "#how",
  },
  {
    id: "devices",
    tab: "Your Connected Devices",
    eyebrow: "ONE PLACE · ALL YOUR CONNECTIONS",
    title: "Keep your connections close",
    description:
      "Find your device coupons, check your plan's validity and manage your connected devices from your account. Less searching. More time for what matters.",
    action: "Open your account",
    href: "/login",
  },
];
function Brand() {
  return (
    <a className="lp-brand" href="/" aria-label="Eshiet Network home">
      <span>
        <Wifi aria-hidden />
      </span>
      <b>
        eshiet <small>network</small>
      </b>
    </a>
  );
}
function Photo({ name, label }: { name: string; label: string }) {
  return <div className={`lp-photo lp-photo-${name}`} role="img" aria-label={label} />;
}
function Phone({ variant = "wallet" }: { variant?: "wallet" | "plans" }) {
  return (
    <div className={`lp-phone lp-device-${variant}`} aria-hidden="true">
      <div className="lp-phone-status">
        <b>9:41</b>
        <span className="lp-phone-island" />
        <span className="lp-phone-signal">
          <i />
          <i />
          <i />
          <i />
          <Wifi />
          <span />
        </span>
      </div>
      {variant === "plans" ? (
        <>
          <div className="lp-coupon-app-heading">
            <span>
              <ArrowLeft />
            </span>
            <b>Coupons</b>
            <span>
              <MoreHorizontal />
            </span>
          </div>
          <div className="lp-coupon-app-balance">
            <span>Wallet balance</span>
            <strong>₦24,850.00</strong>
          </div>
          <div className="lp-coupon-app-space" />
          <div className="lp-coupon-app-actions">
            <span>
              <Ticket />
              Claim
            </span>
            <span>
              <Copy />
              Copy
            </span>
            <span>
              <Smartphone />
              Devices
            </span>
          </div>
          <div className="lp-coupon-app-swatches">
            <i />
            <i />
            <i />
          </div>
        </>
      ) : (
        <>
          <div className="lp-phone-brand">
            <Wifi />
            <b>eshiet</b>
            <span className="lp-mini-notification">
              <Bell />
            </span>
            <span className="lp-mini-avatar">A</span>
          </div>
          <div className="lp-phone-balance">
            <small>Wallet balance</small>
            <strong>₦24,850.00</strong>
            <div>
              <span>
                <ArrowUpRight />
                Fund
              </span>
              <span>
                <ArrowDownLeft />
                Request
              </span>
              <span>
                <InfinityIcon />
                Plans
              </span>
              <span>
                <Ticket />
                Coupon
              </span>
            </div>
          </div>
          <div className="lp-phone-section">
            <b>My activity</b>
            <span>View details ›</span>
          </div>
          <div className="lp-phone-metrics">
            <div>
              <header>
                <span>
                  WALLET<small>Deposits</small>
                </span>
                <i>
                  <ArrowDownLeft />
                </i>
              </header>
              <b>₦5,000.00</b>
              <small className="lp-mini-credit">Payment verified</small>
              <svg viewBox="0 0 100 42" role="presentation">
                <path
                  className="lp-chart-area"
                  d="M0 27 L6 30 L11 24 L17 31 L24 12 L30 18 L34 9 L39 19 L43 21 L49 32 L55 28 L59 31 L67 21 L72 22 L76 13 L81 20 L86 11 L90 17 L95 12 L100 14 L100 42 L0 42Z"
                />
                <path d="M0 27 L6 30 L11 24 L17 31 L24 12 L30 18 L34 9 L39 19 L43 21 L49 32 L55 28 L59 31 L67 21 L72 22 L76 13 L81 20 L86 11 L90 17 L95 12 L100 14" />
              </svg>
            </div>
            <div>
              <header>
                <span>
                  DATA<small>Purchases</small>
                </span>
                <i>
                  <InfinityIcon />
                </i>
              </header>
              <b>₦3,500.00</b>
              <small className="lp-mini-credit">Weekly unlimited</small>
              <svg viewBox="0 0 100 42" role="presentation">
                <path
                  className="lp-chart-area"
                  d="M0 35 L5 32 L10 36 L17 31 L22 37 L29 27 L34 29 L40 14 L46 23 L51 13 L57 17 L63 12 L69 19 L75 8 L80 14 L86 10 L92 12 L100 4 L100 42 L0 42Z"
                />
                <path d="M0 35 L5 32 L10 36 L17 31 L22 37 L29 27 L34 29 L40 14 L46 23 L51 13 L57 17 L63 12 L69 19 L75 8 L80 14 L86 10 L92 12 L100 4" />
              </svg>
            </div>
          </div>
          <div className="lp-phone-section">
            <b>Recent transactions</b>
            <span>View all</span>
          </div>
          <div className="lp-phone-transaction">
            <span>
              <ArrowDownLeft />
            </span>
            <p>
              Wallet funding<small>Completed</small>
            </p>
            <b>+₦5,000</b>
          </div>
          <div className="lp-phone-transaction">
            <span>
              <InfinityIcon />
            </span>
            <p>
              Weekly unlimited<small>Completed</small>
            </p>
            <b>−₦3,500</b>
          </div>
          <div className="lp-phone-nav">
            <span>
              <Wallet />
              Home
            </span>
            <span>
              <Ticket />
              Coupons
            </span>
            <span>
              <Smartphone />
              Devices
            </span>
          </div>
        </>
      )}
    </div>
  );
}
function FeatureVisual() {
  return (
    <div className="lp-feature-art" aria-hidden="true">
      <div className="lp-product-panel">
        <Phone variant="plans" />
        <div className="lp-floating-coupon">
          <header>
            <span>
              <Wifi />
              eshiet
            </span>
            <span className="lp-coupon-symbol">
              <Ticket />
            </span>
          </header>
          <div className="lp-coupon-chip">
            <i />
            <i />
            <i />
            <i />
          </div>
          <strong>ESH •••• •••• 8K2P</strong>
          <footer>
            <span>Weekly unlimited</span>
            <b>2 devices</b>
          </footer>
        </div>
        <div className="lp-floating-receipt">
          <strong>Wallet top-up</strong>
          <div className="lp-receipt-line">
            <span>K</span>
            <p>
              Payment completed<small>Verified by Kora</small>
            </p>
            <ChevronRight />
          </div>
          <div className="lp-receipt-total">
            <b>₦5,000.00</b>
            <span>View receipt</span>
          </div>
        </div>
      </div>
      <div className="lp-plan-photo">
        <Photo name="portrait" label="A customer managing their connection on a phone" />
        <span className="lp-plan-photo-label">Weekly plan</span>
        <strong>₦3,500</strong>
        <a href="/buy" tabIndex={-1}>
          View plans
        </a>
        <div className="lp-plan-photo-footer">
          <Wifi />
          <span>Unlimited data</span>
          <b>7 days</b>
        </div>
      </div>
    </div>
  );
}
export function Home({ offers }: { offers: Plan[] }) {
  const useCases = [
    {
      photo: "shopping",
      label: "People enjoying an everyday moment together",
      title: "Everyday connection",
      text: "From your morning scroll to the things you love. Stay connected to your day.",
      className: "forest",
    },
    {
      photo: "learning",
      label: "A woman using her phone outdoors",
      title: "Learning & creating",
      text: "Make room for your next idea, online class or creative project.",
      className: "mint",
    },
    {
      photo: "listening",
      label: "A passenger enjoying music with headphones",
      title: "Your kind of downtime",
      text: "Your playlists, favourite shows and the moments in between.",
      className: "lime",
    },
    {
      photo: "work",
      label: "Using a phone while working",
      title: "Work from anywhere",
      text: "Emails, calls and your everyday work, at an available Eshiet Wi-Fi site.",
      className: "neutral",
    },
  ];
  return (
    <main className="eshiet-landing">
      <div className="lp-frame">
        <section className="lp-hero">
          <header className="lp-header">
            <Brand />
            <nav className="lp-nav" aria-label="Main navigation">
              <details>
                <summary>
                  How it works <ChevronDown />
                </summary>
                <div>
                  <a href="#how">Explore the features</a>
                  <a href="/help">How to connect</a>
                </div>
              </details>
              <details>
                <summary>
                  Our products <ChevronDown />
                </summary>
                <div>
                  <a href="#plans">Unlimited data plans</a>
                  <a href="/wallet">Eshiet wallet</a>
                  <a href="/coupons">Device coupons</a>
                </div>
              </details>
              <details>
                <summary>
                  Resources <ChevronDown />
                </summary>
                <div>
                  <a href="/help">Help center</a>
                  <a href="/support">Contact support</a>
                  <a href="/terms">Terms &amp; privacy</a>
                </div>
              </details>
              <a href="#plans">Pricing</a>
            </nav>
            <div className="lp-header-actions">
              <a href="/login" className="lp-sign-in">
                Sign in
              </a>
              <a className="lp-button" href="/register">
                Open an account
              </a>
            </div>
            <details className="lp-mobile-menu">
              <summary aria-label="Open navigation">
                <Menu />
              </summary>
              <nav aria-label="Mobile navigation">
                <a href="#how">How it works</a>
                <a href="#plans">Our plans</a>
                <a href="/help">Help center</a>
                <a href="/login">Sign in</a>
              </nav>
            </details>
          </header>
          <div className="lp-hero-copy">
            <h1>
              The unlimited data that
              <br />
              keeps life moving.
            </h1>
            <p>
              From workdays to your downtime, stay connected with
              <br className="lp-desktop-break" /> simple plans and a wallet that puts you in control.
            </p>
            <a className="lp-button lp-hero-cta" href="#plans">
              Discover our plans
            </a>
            <small className="lp-hero-note">Daily, weekly or monthly. Choose what works for you.</small>
            <div className="lp-hero-proof">
              <span>
                <Wifi /> Unlimited data
              </span>
              <i />
              <span>One simple connection</span>
            </div>
          </div>
          <div className="lp-hero-gallery" aria-hidden="true">
            <div className="lp-hero-photo lp-hero-photo-one">
              <Photo name="woman" label="A customer using a phone" />
            </div>
            <div className="lp-hero-photo lp-hero-photo-two">
              <Photo name="friends" label="Friends spending time together" />
            </div>
            <Phone />
            <div className="lp-hero-photo lp-hero-photo-three">
              <Photo name="payment" label="A card payment at a terminal" />
            </div>
            <div className="lp-hero-photo lp-hero-photo-four">
              <Photo name="man" label="A customer using a phone" />
            </div>
          </div>
        </section>
        <section className="lp-benefits" aria-label="Eshiet Network at a glance">
          <span>
            <InfinityIcon />
            Unlimited
          </span>
          <span>
            <Wallet />
            One wallet
          </span>
          <span>
            <Zap />
            Daily
          </span>
          <span>
            <Wifi />
            Weekly
          </span>
          <span>
            <Globe2 />
            Monthly
          </span>
          <span>
            <Ticket />
            Coupons
          </span>
          <span>
            <ShieldCheck />
            Your account
          </span>
        </section>
        <section className="lp-features" id="how">
          <header className="lp-section-intro">
            <h2>
              Simple features that power
              <br />
              your everyday connection
            </h2>
            <p>
              One place to fund your wallet, choose your plan
              <br />
              and keep your devices connected.
            </p>
          </header>
          <div className="lp-feature-tabs" role="tablist" aria-label="Explore Eshiet features">
            {features.map((feature, i) => (
              <button
                key={feature.id}
                id={`feature-tab-${feature.id}`}
                role="tab"
                type="button"
                aria-selected={i === 0}
                aria-controls={`feature-panel-${feature.id}`}
                tabIndex={i === 0 ? 0 : -1}
                data-feature-tab={feature.id}
              >
                {feature.tab}
              </button>
            ))}
          </div>
          <div className="lp-feature-layout">
            <div className="lp-feature-copy">
              {features.map((feature, i) => (
                <section
                  key={feature.id}
                  id={`feature-panel-${feature.id}`}
                  role="tabpanel"
                  aria-labelledby={`feature-tab-${feature.id}`}
                  hidden={i !== 0}
                >
                  <span>{feature.eyebrow}</span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <a className="lp-button lp-button-dark" href={feature.href}>
                    {feature.action}
                  </a>
                </section>
              ))}
            </div>
            <FeatureVisual />
          </div>
        </section>
        <section className="lp-use-cases">
          <header className="lp-section-intro">
            <h2>
              For the way you work, learn
              <br />
              &amp; everything in between.
            </h2>
            <p>Make more room for your everyday life — with unlimited data that fits your pace.</p>
          </header>
          <section className="lp-use-case-track" aria-label="Ways to use your unlimited data">
            {useCases.map((item) => (
              <a className={`lp-use-case lp-use-case-${item.className}`} href="#plans" key={item.title}>
                <Photo name={item.photo} label={item.label} />
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </a>
            ))}
          </section>
        </section>
        <section className="lp-pricing" id="plans">
          <header className="lp-section-intro">
            <h2>A plan for your kind of day.</h2>
            <p>Unlimited data. Clear prices. Your choice.</p>
          </header>
          <div className="lp-pricing-grid">
            {offers.map((plan) => (
              <article key={plan.id}>
                <p>{plan.name}</p>
                <h3>
                  {money(plan.price)}
                  <small>/{plan.days === 1 ? "24 hours" : `${plan.days} days`}</small>
                </h3>
                <ul>
                  <li>
                    <Check />
                    Unlimited data
                  </li>
                  <li>
                    <Check />
                    {plan.coupons} device coupon{plan.coupons > 1 ? "s" : ""}
                  </li>
                  <li>
                    <Check />
                    {plan.days === 1 ? "24 hours" : `${plan.days} days`} of access
                  </li>
                </ul>
                <a className="lp-button lp-button-dark" href={`/buy?planId=${plan.id}`}>
                  Choose {plan.name}
                </a>
              </article>
            ))}
          </div>
        </section>
        <section className="lp-final-cta">
          <div>
            <h2>
              Your next connection
              <br />
              starts here.
            </h2>
            <p>One account. Your wallet, plans and coupons.</p>
          </div>
          <a className="lp-button" href="/register">
            Open an account <ArrowUpRight />
          </a>
        </section>
        <footer className="lp-footer">
          <Brand />
          <span>© {new Date().getFullYear()} Eshiet Network</span>
          <div>
            <a href="/support">Help &amp; support</a>
            <a href="/terms">Terms &amp; privacy</a>
          </div>
        </footer>
      </div>
    </main>
  );
}
