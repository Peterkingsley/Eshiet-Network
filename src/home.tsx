import { ArrowUpRight, Check, Laptop, Menu, Smartphone, Ticket, Wallet, Wifi } from "lucide-react";
import { money, deviceLimit, type Plan } from "./core.js";

function Brand() {
  return (
    <a className="en-brand" href="/" aria-label="Eshiet Network home">
      <span>
        <Wifi aria-hidden size={22} />
      </span>
      <b>
        eshiet <span>network</span>
      </b>
    </a>
  );
}
function ConnectionPreview() {
  return (
    <div
      className="en-connection"
      role="img"
      aria-label="One Eshiet coupon connects your devices at an Eshiet Wi-Fi location"
    >
      <div className="en-signal-rings" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="en-device en-device-laptop" aria-hidden="true">
        <Laptop size={30} />
        <span>YOUR WORK. YOUR WORLD.</span>
        <b>Room for the big ideas.</b>
        <div className="en-device-lines">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="en-network-core" aria-hidden="true">
        <Wifi size={54} />
        <b>eshiet</b>
        <span>STAY IN YOUR FLOW</span>
      </div>
      <div className="en-device en-device-phone" aria-hidden="true">
        <Smartphone size={26} />
        <span>YOUR EVERYDAY</span>
        <b>
          A little more
          <br />
          of what you love.
        </b>
        <div className="en-phone-symbol">∞</div>
      </div>
      <div className="en-connection-caption">
        <span>
          <i /> UNLIMITED WI-FI
        </span>
        <span>One code. Your connection.</span>
      </div>
    </div>
  );
}
const useCases = [
  {
    key: "students",
    tab: "Students",
    title: "Your study session shouldn't end when your data does.",
    description:
      "From online classes to your next submission, choose the time you need and connect at an Eshiet Wi-Fi location.",
  },
  {
    key: "work",
    tab: "Work & business",
    title: "Make room for your work. Leave the data counting behind.",
    description:
      "Choose a weekly or monthly plan and use the same coupon on your laptop and phone. Two devices, one simple plan.",
  },
  {
    key: "everyday",
    tab: "Everyday life",
    title: "Catch up, keep in touch, and make time for what you enjoy.",
    description:
      "A quick day online or a full month connected: pay for the duration that fits your routine, straight from your wallet.",
  },
];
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
  return (
    <main className="eshiet-landing" id="main">
      <a className="en-skip" href="#how-it-works">
        Skip to content
      </a>
      <header className="en-header en-container">
        <Brand />
        <nav aria-label="Main">
          <a href="#how-it-works">How it works</a>
          <a href="#plans">Data plans</a>
          <a href="#uses">Use cases</a>
          <a href="#faq">FAQs</a>
        </nav>
        <div className="en-header-actions">
          <a href="/login">Log in</a>
          <a className="en-button" href="/register">
            Get connected <ArrowUpRight size={15} />
          </a>
        </div>
        <details className="en-mobile-menu">
          <summary aria-label="Open navigation">
            <Menu size={22} />
          </summary>
          <nav aria-label="Mobile">
            <a href="#how-it-works">How it works</a>
            <a href="#plans">Data plans</a>
            <a href="#uses">Use cases</a>
            <a href="#faq">FAQs</a>
            <a href="/login">Log in</a>
          </nav>
        </details>
      </header>
      <section className="en-hero en-container" aria-labelledby="hero-title">
        <div className="en-hero-top">
          <span className="en-kicker">ESHIET NETWORK / UNLIMITED WI-FI</span>
          <span className="en-hero-index">01 — YOUR EVERYDAY, CONNECTED</span>
        </div>
        <div className="en-hero-copy">
          <h1 id="hero-title">
            More life.
            <br />
            <span>Less limits.</span>
          </h1>
          <div className="en-hero-aside">
            <p>
              For the class you can't miss. The work you want to finish. The people you want to reach.
              Unlimited Wi-Fi, on your time.
            </p>
            <a href="#plans" className="en-button">
              Find your plan <ArrowUpRight size={18} />
            </a>
            <small>From ₦700 a day · At Eshiet Wi-Fi locations</small>
          </div>
        </div>
        <ConnectionPreview />
      </section>
      <section className="en-plans en-container" id="plans">
        <div className="en-section-heading">
          <span className="en-kicker">01 / PICK YOUR PACE</span>
          <h2>
            A day. A week. A month.
            <br />
            Make it your time.
          </h2>
        </div>
        <div className="en-plan-grid">
          {offers.map((plan) => (
            <article
              key={plan.id}
              className={`en-price-card${plan.days === 7 ? " en-price-highlight" : ""}`}
            >
              <span className="en-plan-duration">
                {plan.days === 1 ? "24 HOURS" : `${plan.days} DAYS`}
              </span>
              <h3>{plan.name} unlimited</h3>
              <p>
                <strong>{money(plan.price)}</strong>
                <span> / {plan.days === 1 ? "day" : plan.days === 7 ? "week" : "month"}</span>
              </p>
              <ul>
                <li>
                  <Check size={15} />
                  Unlimited data
                </li>
                <li>
                  <Check size={15} />
                  One coupon code
                </li>
                <li>
                  <Check size={15} />
                  {deviceLimit(plan)} device{deviceLimit(plan) === 1 ? "" : "s"}
                </li>
              </ul>
              <a className="en-button" href={`/buy?planId=${plan.id}`}>
                Choose {plan.name} <ArrowUpRight size={16} />
              </a>
            </article>
          ))}
        </div>
        <p className="en-plan-note">
          Available at Eshiet Wi-Fi locations. Plan validity starts when your purchase is confirmed.
        </p>
      </section>
      <section className="en-start en-container" id="how-it-works" aria-labelledby="start-title">
        <div className="en-start-intro">
          <span className="en-kicker">02 / FROM ACCOUNT TO ONLINE</span>
          <h2 id="start-title">
            Less setup.
            <br />
            More getting on with it.
          </h2>
          <p>
            Your wallet handles payment. Your coupon connects your device. Everything stays in your
            Eshiet account.
          </p>
          <a href="/register" className="en-text-link">
            Create your account <ArrowUpRight size={17} />
          </a>
        </div>
        <ol className="en-start-steps">
          {[
            [
              Wallet,
              "Add money to your wallet",
              "Choose an amount and complete secure checkout in Naira. Your verified deposit is ready for you to spend.",
            ],
            [
              Ticket,
              "Choose your time. Get your code.",
              "Buy a Daily, Weekly or Monthly plan from your balance. Each purchase gives you one coupon code.",
            ],
            [
              Wifi,
              "Claim on the device you want online",
              "At an Eshiet Wi-Fi location, open the claim screen on your device and enter your code. Weekly and Monthly let you claim on a second device too.",
            ],
          ].map(([Icon, title, description], i) => {
            const StepIcon = Icon as typeof Wallet;
            return (
              <li key={String(title)}>
                <span className="en-step-number">0{i + 1}</span>
                <div>
                  <StepIcon size={22} aria-hidden />
                  <h3>{String(title)}</h3>
                  <p>{String(description)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="en-uses" id="uses">
        <div className="en-container">
          <span className="en-kicker">03 / MAKE SPACE FOR YOUR EVERYDAY</span>
          <h2>
            What will you make
            <br />
            time for?
          </h2>
          <div className="en-use-tabs" role="tablist" aria-label="Ways to use Eshiet">
            {useCases.map((item, i) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                id={`use-tab-${item.key}`}
                aria-selected={i === 0}
                aria-controls={`use-panel-${item.key}`}
                tabIndex={i === 0 ? 0 : -1}
                data-feature-tab=""
              >
                {item.tab}
              </button>
            ))}
          </div>
          {useCases.map((item, i) => (
            <div
              className="en-use-panel"
              key={item.key}
              id={`use-panel-${item.key}`}
              role="tabpanel"
              aria-labelledby={`use-tab-${item.key}`}
              hidden={i !== 0}
            >
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <a href="/register" className="en-text-link">
                  Find your connection <ArrowUpRight size={16} />
                </a>
              </div>
              <div className="en-life-note">
                <span className="en-life-mark" aria-hidden="true">
                  {i === 0 ? "Aa" : i === 1 ? "↗" : "∞"}
                </span>
                <span className="en-kicker">
                  {i === 0
                    ? "LEARN SOMETHING NEW"
                    : i === 1
                      ? "MOVE YOUR IDEAS FORWARD"
                      : "KEEP YOUR PEOPLE CLOSE"}
                </span>
                <p>
                  {i === 0
                    ? "One more lesson. One step closer."
                    : i === 1
                      ? "From the first draft to the final send."
                      : "The everyday moments that matter."}
                </p>
                <span className="en-life-foot">YOUR TIME. YOUR CONNECTION.</span>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="en-faq en-container" id="faq">
        <div className="en-faq-intro">
          <span className="en-kicker">A FEW THINGS TO KNOW</span>
          <h2>
            Before you
            <br />
            get connected.
          </h2>
          <p>
            Need a hand? Our <a href="/help">help centre</a> is here for you.
          </p>
        </div>
        <div className="en-faq-list">
          {faqs.map(([question, answer], i) => (
            <details key={question} open={i === 0}>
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
        <div className="en-container">
          <div className="en-footer-cta">
            <h2>
              Your time is yours.
              <br />
              Get connected.
            </h2>
            <a href="/register" className="en-button">
              Create your account <ArrowUpRight size={16} />
            </a>
          </div>
          <div className="en-footer-grid">
            <div>
              <Brand />
              <p>
                Unlimited data for your everyday.
                <br />A simple wallet. One code. Your connection.
              </p>
              <small>Available at Eshiet Wi-Fi locations.</small>
            </div>
            <nav aria-label="Product">
              <h3>PRODUCT</h3>
              <a href="#how-it-works">How it works</a>
              <a href="#plans">Data plans</a>
              <a href="/wallet">Wallet</a>
              <a href="/coupons">My coupons</a>
            </nav>
            <nav aria-label="Help">
              <h3>HERE TO HELP</h3>
              <a href="/help">Help centre</a>
              <a href="/support">Contact support</a>
              <a href="/terms">Terms &amp; privacy</a>
            </nav>
            <nav aria-label="Account">
              <h3>YOUR ACCOUNT</h3>
              <a href="/register">Create an account</a>
              <a href="/login">Log in</a>
              <a href="/devices">My devices</a>
            </nav>
          </div>
          <div className="en-footer-wordmark" aria-hidden="true">
            eshiet network<span>↗</span>
          </div>
          <div className="en-footer-bottom">
            <span>© {new Date().getFullYear()} Eshiet Network</span>
            <span>Stay connected to what matters.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
