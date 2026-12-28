import { Check, ChevronRight, MapPin, Menu, Smartphone, Ticket, Wallet, Wifi } from "lucide-react";
import { money, deviceLimit, type Plan } from "./core.js";

function Brand() {
  return (
    <a className="en-brand" href="/" aria-label="Eshiet Network home">
      <span>
        <Wifi size={21} aria-hidden />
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
    "Create an account, fund your wallet and buy a plan. You receive one coupon code, which you claim on the device you want to connect at an Eshiet Wi-Fi location.",
  ],
  [
    "How many devices can I connect?",
    "Daily allows one device. Weekly and Monthly allow two different devices using the same coupon code. Reconnecting a registered device doesn't use another slot.",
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

export function Home({ offers }: { offers: Plan[] }) {
  const dailyPlan = offers.find((plan) => plan.days === 1);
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
          <p className="en-overline">Prepaid internet access</p>
          <h1 id="hero-title">
            Unlimited Wi-Fi
            <br />
            {dailyPlan ? `from ${money(dailyPlan.price)}` : "for your devices"}
          </h1>
          <p className="en-hero-description">
            Choose a daily, weekly or monthly plan and connect at an Eshiet Wi-Fi location. Pay in Naira
            from your Eshiet wallet.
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
        <aside className="en-service-info" aria-labelledby="service-heading">
          <h2 id="service-heading">About the service</h2>
          <dl>
            <div>
              <MapPin size={20} aria-hidden />
              <dt>Where it works</dt>
              <dd>Within range of an Eshiet Wi-Fi location.</dd>
            </div>
            <div>
              <Smartphone size={20} aria-hidden />
              <dt>Devices included</dt>
              <dd>One device on Daily. Two on Weekly and Monthly.</dd>
            </div>
            <div>
              <Ticket size={20} aria-hidden />
              <dt>How you connect</dt>
              <dd>Purchase a plan, then claim your coupon on each device.</dd>
            </div>
          </dl>
        </aside>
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
            <article className="en-price-card" key={plan.id}>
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
                  Unlimited data
                </li>
                <li>
                  <Check size={16} aria-hidden />
                  {deviceLimit(plan)} device{deviceLimit(plan) === 1 ? "" : "s"}
                </li>
                <li>
                  <Check size={16} aria-hidden />
                  One coupon code per purchase
                </li>
              </ul>
              <a className="en-button" href={`/buy?planId=${plan.id}`}>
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
      <section
        className="en-availability en-container"
        id="availability"
        aria-labelledby="availability-heading"
      >
        <span className="en-location-icon">
          <MapPin size={25} aria-hidden />
        </span>
        <div>
          <h2 id="availability-heading">Check availability before purchasing</h2>
          <p>
            Eshiet plans provide access to our Wi-Fi network at supported locations. They are not mobile
            SIM data bundles. If you're unsure whether your location is covered, contact our support team
            before buying a plan.
          </p>
        </div>
        <a className="en-button en-button-secondary" href="/support">
          Ask about coverage
          <ChevronRight size={16} aria-hidden />
        </a>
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
            <h3>Fund your wallet</h3>
            <p>
              Create an account, enter the amount you want to add and complete secure checkout. Your
              balance updates after payment is verified.
            </p>
          </li>
          <li>
            <Ticket size={24} aria-hidden />
            <h3>Purchase a plan</h3>
            <p>
              Choose Daily, Weekly or Monthly and pay from your wallet. Your coupon code will appear in
              your account after purchase.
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
            <p>Prepaid unlimited Wi-Fi at Eshiet Network locations.</p>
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
