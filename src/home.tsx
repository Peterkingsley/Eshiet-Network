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
    eyebrow: "01 · FUND YOUR WALLET",
    title: "Fund now. Buy when you're ready.",
    description:
      "Add money to your wallet, then use your balance to buy a plan when you need it. Funding your wallet doesn't buy a plan automatically. You choose when to spend.",
    action: "Create an account",
    href: "/register",
  },
  {
    id: "plans",
    tab: "Unlimited Data Plans",
    eyebrow: "02 · CHOOSE YOUR PLAN",
    title: "Pay for the time you need.",
    description:
      "Need Wi-Fi for today, this week or the whole month? Choose your duration and pay from your wallet. Your purchase gives you the coupon codes to connect your devices.",
    action: "View data plans",
    href: "#plans",
  },
  {
    id: "coupons",
    tab: "Simple Device Coupons",
    eyebrow: "03 · CLAIM YOUR COUPON",
    title: "Your code connects your device.",
    description:
      "Every purchase gives you one coupon code. Claim it at an Eshiet Wi-Fi location: Daily connects one device; Weekly and Monthly connect two devices using the same code.",
    action: "How to claim a coupon",
    href: "/help",
  },
  {
    id: "devices",
    tab: "Your Connected Devices",
    eyebrow: "KEEP TRACK OF YOUR ACCESS",
    title: "Know when your plan ends.",
    description:
      "Check your connected devices, find your coupon codes and see when your access expires. Your account keeps your plan details together, ready when you need them.",
    action: "Sign in to your account",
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
  const startingPrice = offers.length ? money(Math.min(...offers.map((plan) => plan.price))) : null;
  const useCases = [
    {
      photo: "shopping",
      label: "People enjoying an everyday moment together",
      title: "Keep in touch",
      text: "Catch up on messages, share the moment and make time for the people you love.",
      className: "forest",
    },
    {
      photo: "learning",
      label: "A woman using her phone outdoors",
      title: "Learn something new",
      text: "Join an online class, follow a tutorial or send off your next project.",
      className: "mint",
    },
    {
      photo: "listening",
      label: "A passenger enjoying music with headphones",
      title: "Press play",
      text: "Put on your playlist or settle into the next episode when it's time to unwind.",
      className: "lime",
    },
    {
      photo: "work",
      label: "Using a phone while working",
      title: "Get work done",
      text: "Send the file, join the call and work online at an Eshiet Wi-Fi location.",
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
                  <a href="#how">Fund, choose and connect</a>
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
                Create an account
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
              Work, learn and stream with unlimited Wi-Fi{startingPrice ? ` from ${startingPrice}` : ""}.
              <br className="lp-desktop-break" /> Connect at an Eshiet Wi-Fi location.
            </p>
            <a className="lp-button lp-hero-cta" href="#plans">
              View data plans
            </a>
            <small className="lp-hero-note">Daily, weekly or monthly. You choose.</small>
            <div className="lp-hero-proof">
              <span>
                <Wifi /> Unlimited Wi-Fi
              </span>
              <i />
              <span>At Eshiet locations</span>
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
              From wallet to Wi-Fi
              <br />
              in three steps.
            </h2>
            <p>
              Fund your wallet. Choose your duration.
              <br />
              Claim your coupon on the device you want to connect.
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
              Get the work done.
              <br />
              Then press play.
            </h2>
            <p>For your next class, call or episode. Choose how you spend your time online.</p>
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
            <h2>One day or the whole month?</h2>
            <p>Compare the price, duration and number of devices. Choose what you need.</p>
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
                    One coupon · {plan.device_limit ?? plan.coupons} device
                    {(plan.device_limit ?? plan.coupons) > 1 ? "s" : ""}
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
              Ready for your
              <br />
              next connection?
            </h2>
            <p>Create an account, fund your wallet and choose a plan.</p>
          </div>
          <a className="lp-button" href="/register">
            Create an account <ArrowUpRight />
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
