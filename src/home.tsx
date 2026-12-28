import { Check, ChevronRight, MapPin, Menu, Ticket, Wallet, Wifi } from "lucide-react";
import { money, deviceLimit, type Plan } from "./core.js";

function Brand() {
  return (
    <a className="en-brand" href="/" aria-label="Eshiet Network home">
      <span>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M4 3h18l-3 4H4zm0 7h14l-3 4H4zm0 7h10l-3 4H4z" />
        </svg>
      </span>
      <b>
        Eshiet <span>Network</span>
      </b>
    </a>
  );
}
const faqs = [
  [
    "How does Eshiet Network work?",
    "Choose a plan and sign in. Pay at checkout or use your wallet balance. You receive one coupon code, which you claim on the device you want to connect at an Eshiet Wi-Fi location.",
  ],
  [
    "How many devices can I connect?",
    "Daily allows one device. Weekly and Monthly allow two different devices using the same coupon code. Reconnecting a registered device doesn't use another slot.",
  ],
  [
    "What speed can I expect?",
    "The plan speed is shared by connected devices. Signal strength and the number of people using a hotspot affect actual speeds. We haven’t published measured speeds or a fair-use threshold. Ask support about your site before relying on it for live classes or video calls.",
  ],
  [
    "How do I fund my wallet?",
    "Enter an amount in your wallet and complete Kora's secure checkout using an available payment method. Your balance updates after payment is verified. Funding alone doesn't buy a plan.",
  ],
  [
    "When does my plan start?",
    "Your plan starts when your purchase is confirmed. Daily lasts 24 hours, Weekly lasts 7 days and Monthly lasts 30 days. You can renew after your current plan expires.",
  ],
  [
    "Can I use my coupon anywhere?",
    "You need to be at an available Eshiet Wi-Fi location to connect. The coupon gives you access to our Wi-Fi network; it is not a mobile SIM data bundle.",
  ],
];

export function Home({
  offers,
  locations,
  area,
}: {
  offers: Plan[];
  locations: { name: string; public_address: string }[];
  area: string;
}) {
  const dailyPlan = offers.find((plan) => plan.days === 1);
  const matches = locations.filter((site) =>
    area
      .toLowerCase()
      .split(/\s+/)
      .every((word) => `${site.name} ${site.public_address}`.toLowerCase().includes(word)),
  );
  const lowestDailyRate = Math.min(...offers.map((plan) => plan.price / plan.days));
  return (
    <main className="eshiet-landing" id="main">
      <a className="en-skip" href="#plans">
        Skip to plans
      </a>
      <header className="en-header en-container">
        <Brand />
        <nav aria-label="Main">
          <a href="#plans">Internet plans</a>
          <a href="#availability">Availability</a>
          <a href="#how-it-works">How to connect</a>
          <a href="#faq">FAQs</a>
        </nav>
        <div className="en-header-actions">
          <a href="/login">Sign in</a>
          <a className="en-button" href="/register">
            Create account
          </a>
        </div>
        <details className="en-mobile-menu">
          <summary aria-label="Open navigation">
            <Menu size={22} />
          </summary>
          <nav aria-label="Mobile">
            <a href="#plans">Internet plans</a>
            <a href="#availability">Availability</a>
            <a href="#how-it-works">How to connect</a>
            <a href="#faq">FAQs</a>
            <a href="/login">Sign in</a>
            <a href="/register">Create account</a>
          </nav>
        </details>
      </header>
      <section className="en-hero en-container" aria-labelledby="hero-title">
        <div className="en-hero-copy">
          <p className="en-overline">Eshiet prepaid Wi-Fi</p>
          <h1 id="hero-title">
            Unlimited Wi-Fi.
            <br />
            One fixed price.
          </h1>
          <p className="en-hero-description">
            Connect your phone or laptop at an Eshiet hotspot. Choose how long you need,
            {dailyPlan ? ` from ${money(dailyPlan.price)} for 24 hours` : " from a day to a month"}, and
            use unlimited data until your plan ends.
          </p>
          <div className="en-hero-actions">
            <a className="en-button" href="#plans">
              View internet plans <ChevronRight size={17} aria-hidden />
            </a>
            <a className="en-text-link" href="#availability">
              Check availability
            </a>
          </div>
          <p className="en-hero-note">
            Already have a coupon? <a href="/portal">Claim it here</a>.
          </p>
        </div>
        <figure className="en-hero-photo">
          <img
            src="/assets/images/eshiet-mobile-user.webp"
            alt="A man using his phone outside"
            fetchPriority="high"
            width="740"
            height="920"
          />
        </figure>
      </section>
      <section
        className="en-availability en-container"
        id="availability"
        aria-labelledby="availability-heading"
      >
        <MapPin size={28} aria-hidden />
        <div>
          <h2 id="availability-heading">Find an Eshiet hotspot</h2>
          <p>
            Search by community, street or site name. You need to be within Wi-Fi range of the hotspot to
            connect.
          </p>
          <form action="/#availability" method="get" className="en-location-search">
            <label htmlFor="area">Location</label>
            <input
              id="area"
              name="area"
              type="search"
              maxLength={120}
              defaultValue={area}
              placeholder="Street or community"
            />
            <button className="en-button" type="submit">
              Check coverage
            </button>
          </form>
          {matches.length ? (
            <ul>
              {matches.map((site) => (
                <li key={site.name}>
                  <strong>{site.name}</strong> · {site.public_address}
                </li>
              ))}
            </ul>
          ) : (
            <p>
              {area
                ? `No published hotspot matches “${area}”.`
                : "Hotspot addresses have yet to be published."}{" "}
              <a href="/support">Confirm your location with support</a> before buying.
            </p>
          )}
        </div>
      </section>
      <section className="en-plans en-container" id="plans" aria-labelledby="plans-heading">
        <div className="en-section-heading">
          <div>
            <h2 id="plans-heading">Internet plans</h2>
            <p>All plans include unlimited data for the duration you choose.</p>
          </div>
          <span>Prices in Nigerian Naira</span>
        </div>
        <div className="en-plan-grid">
          {offers.map((plan) => (
            <article
              className={
                plan.days === 30 && plan.price / plan.days === lowestDailyRate
                  ? "en-price-card en-best"
                  : "en-price-card"
              }
              key={plan.id}
            >
              <div className="en-plan-title">
                <h3>{plan.name}</h3>
                <span>{plan.days === 1 ? "24 hours" : `${plan.days} days`}</span>
              </div>
              <p className="en-plan-price">
                <strong>{money(plan.price)}</strong>
                <span>per {plan.days === 1 ? "day" : plan.days === 7 ? "week" : "30 days"}</span>
              </p>
              <ul>
                <li>
                  <Check size={16} aria-hidden />
                  Unlimited data · up to {plan.mbps} Mbps
                </li>
                <li>
                  <Check size={16} aria-hidden />
                  {deviceLimit(plan)} device{deviceLimit(plan) === 1 ? "" : "s"}
                </li>
                <li>
                  <Check size={16} aria-hidden />
                  {plan.price / plan.days === lowestDailyRate
                    ? "Lowest cost per day"
                    : "Single prepaid payment"}
                </li>
              </ul>
              <a className="en-button" href={`/buy/confirm?planId=${plan.id}`}>
                Choose {plan.name}
                <ChevronRight size={16} aria-hidden />
              </a>
            </article>
          ))}
        </div>
        <p className="en-plan-note">
          Your plan starts when the purchase is confirmed. Weekly and Monthly use the same coupon code
          for both devices.
        </p>
      </section>
      <section className="en-use en-container" aria-labelledby="use-heading">
        <div>
          <p className="en-overline">Why Eshiet?</p>
          <h2 id="use-heading">Choose by time, not gigabytes</h2>
          <p>
            Pay once for the period you need. Every plan includes unlimited data while you are at a
            supported site.
          </p>
        </div>
        <dl>
          <dt>For a day of classes</dt>
          <dd>Connect one phone or laptop for 24 hours.</dd>
          <dt>For home and everyday use</dt>
          <dd>Use one weekly or monthly pass across two devices.</dd>
          <dt>For work at a hotspot</dt>
          <dd>Keep your laptop and phone connected on the same plan for up to 30 days.</dd>
        </dl>
      </section>
      <section className="en-start en-container" id="how-it-works" aria-labelledby="start-heading">
        <div className="en-section-heading">
          <div>
            <h2 id="start-heading">How to connect</h2>
            <p>Set up your account and connect your device in three steps.</p>
          </div>
        </div>
        <ol className="en-start-steps">
          <li>
            <Wallet size={24} aria-hidden />
            <h3>Choose your plan</h3>
            <p>Check the hotspot directory, choose your duration and sign in to review the price.</p>
          </li>
          <li>
            <Ticket size={24} aria-hidden />
            <h3>Pay for access</h3>
            <p>
              Pay securely through checkout or use your wallet balance. After payment is confirmed, your
              access code appears in your account.
            </p>
          </li>
          <li>
            <Wifi size={24} aria-hidden />
            <h3>Claim your coupon</h3>
            <p>
              At an Eshiet Wi-Fi location, open the claim page on the device you want to connect and
              enter your code. Repeat on your second device if included.
            </p>
          </li>
        </ol>
        <a className="en-text-link" href="/help">
          Read the connection guide <ChevronRight size={16} aria-hidden />
        </a>
      </section>
      <section className="en-faq en-container" id="faq" aria-labelledby="faq-heading">
        <div className="en-faq-intro">
          <h2 id="faq-heading">Frequently asked questions</h2>
          <p>More information about payments, plans and connecting your devices.</p>
          <a className="en-text-link" href="/help">
            Visit the help centre
            <ChevronRight size={16} aria-hidden />
          </a>
        </div>
        <div className="en-faq-list">
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary>
                {question}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="en-footer">
        <div className="en-container en-footer-grid">
          <div>
            <Brand />
            <p>
              Eshiet Network provides prepaid Wi-Fi at local hotspots. Our aim is to make the cost of
              getting online predictable.
            </p>
          </div>
          <nav aria-label="Service">
            <h2>Service</h2>
            <a href="#plans">Internet plans</a>
            <a href="#availability">Availability</a>
            <a href="#how-it-works">How to connect</a>
          </nav>
          <nav aria-label="Support">
            <h2>Support</h2>
            <a href="/help">Help centre</a>
            <a href="/support">Contact support</a>
            <a href="/terms">Terms &amp; privacy</a>
          </nav>
          <nav aria-label="Account">
            <h2>Account</h2>
            <a href="/register">Create account</a>
            <a href="/login">Sign in</a>
            <a href="/portal">Claim a coupon</a>
          </nav>
        </div>
        <div className="en-container en-footer-bottom">
          <span>© {new Date().getFullYear()} Eshiet Network. All rights reserved.</span>
          <a href="/support">Need help? Contact support</a>
        </div>
      </footer>
    </main>
  );
}
