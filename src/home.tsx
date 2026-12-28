import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Laptop,
  Menu,
  ShieldCheck,
  Smartphone,
  Ticket,
  Wallet,
  Wifi,
  Zap,
} from "lucide-react";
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
function DashboardPreview() {
  return (
    <div className="en-browser" aria-hidden="true">
      <div className="en-browser-bar">
        <i />
        <i />
        <i />
        <span>network.eshietfoundation.xyz</span>
        <ShieldCheck size={12} />
      </div>
      <div className="en-preview-app">
        <aside className="en-preview-sidebar">
          <span className="en-mini-brand">
            <Wifi size={16} /> eshiet<span>network</span>
          </span>
          {["Overview", "Buy data", "My coupons", "Transactions", "My devices"].map((label, i) => (
            <span className={i === 0 ? "selected" : ""} key={label}>
              {label}
            </span>
          ))}
          <small>
            Your everyday
            <br />
            connection.
          </small>
        </aside>
        <div className="en-preview-main">
          <p>
            Welcome back, Kingsley <span>YOUR ACCOUNT</span>
          </p>
          <div className="en-preview-balance">
            <Wallet size={20} />
            <small>WALLET BALANCE</small>
            <strong>
              ₦12,500<span>.00</span>
            </strong>
            <div>
              <b>+ Fund wallet</b>
              <span>
                View history <ArrowUpRight size={10} />
              </span>
            </div>
          </div>
          <div className="en-preview-heading">
            Your connection{" "}
            <span>
              View all <ChevronRight size={10} />
            </span>
          </div>
          <div className="en-preview-order">
            <span className="en-preview-icon">
              <Ticket size={16} />
            </span>
            <span>
              <b>Weekly unlimited</b>
              <small>One coupon · 2 device slots</small>
            </span>
            <em>Coupon ready</em>
          </div>
          <div className="en-preview-heading">Recent activity</div>
          {[
            ["Wallet funded", "+₦5,000"],
            ["Daily unlimited", "−₦700"],
            ["Monthly unlimited", "−₦10,000"],
          ].map(([name, amount], i) => (
            <div className="en-preview-row" key={name}>
              <span>{i === 0 ? <ArrowDownLeft size={13} /> : <Wifi size={13} />}</span>
              <b>{name}</b>
              <small>{amount}</small>
              <i>
                <Check size={9} /> Completed
              </i>
            </div>
          ))}
        </div>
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
    steps: ["Fund your wallet", "Pick a daily plan", "Get your device connected"],
  },
  {
    key: "work",
    tab: "Work & business",
    title: "Make room for your work. Leave the data counting behind.",
    description:
      "Choose a weekly or monthly plan and use the same coupon on your laptop and phone. Two devices, one simple plan.",
    steps: ["Choose your plan", "Receive one coupon", "Claim on two devices"],
  },
  {
    key: "everyday",
    tab: "Everyday life",
    title: "Catch up, keep in touch, and make time for what you enjoy.",
    description:
      "A quick day online or a full month connected: pay for the duration that fits your routine, straight from your wallet.",
    steps: ["Choose your duration", "Pay from your wallet", "Keep track in your account"],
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
      <section className="en-hero en-container" id="how-it-works">
        <div className="en-hero-copy">
          <span className="en-kicker">
            <span /> YOUR EVERYDAY CONNECTION
          </span>
          <h1>
            Fund once.
            <br />
            Connect anytime.
          </h1>
          <p>
            Top up your wallet in Naira, choose an unlimited data plan, and get one simple code to
            connect your devices.
          </p>
          <div className="en-hero-actions">
            <a href="/register" className="en-button">
              Create your account <ArrowUpRight size={17} />
            </a>
            <a href="#plans" className="en-text-link">
              Explore plans <ChevronRight size={15} />
            </a>
          </div>
          <small>
            <ShieldCheck size={14} /> Secure payments. Clear prices. Your choice of plan.
          </small>
        </div>
        <div className="en-hero-product">
          <DashboardPreview />
          <span className="en-preview-caption">A preview of your Eshiet account</span>
        </div>
      </section>
      <section className="en-benefits en-container" aria-label="Why choose Eshiet">
        {[
          ["Unlimited data", "Focus on what you're doing, not how many megabytes are left."],
          ["One simple code", "One coupon per purchase. One or two devices, depending on your plan."],
          ["Pay in Naira", "Fund your wallet through secure checkout and buy when you're ready."],
          ["Your kind of plan", "A day, a week or a month. Pick the duration that fits your life."],
        ].map(([title, description]) => (
          <article key={title}>
            <h2>{title}</h2>
            <p>{description}</p>
          </article>
        ))}
      </section>
      <section className="en-why en-container" aria-labelledby="why-title">
        <div className="en-section-copy">
          <span className="en-kicker">WHY ESHIET NETWORK</span>
          <h2 id="why-title">
            Good Wi-Fi.
            <br />
            Less to think about.
          </h2>
          <p>
            Getting connected should feel simple. Keep your funds, plans, coupon and connected devices
            together in one account. You choose the plan. We'll keep the details in one place.
          </p>
          <a href="/help" className="en-text-link">
            Get to know Eshiet <ArrowUpRight size={16} />
          </a>
        </div>
        <div className="en-why-grid">
          <article>
            <div className="en-proof-pill">
              <Wifi size={14} />
              <b>Daily unlimited</b>
              <span>₦700</span>
            </div>
            <h3>Know the price upfront</h3>
            <p>Choose a plan with a clear price and duration. No guessing what you're paying for.</p>
          </article>
          <article>
            <span className="en-icon-box">
              <Zap size={19} />
            </span>
            <h3>Your coupon, ready to use</h3>
            <p>Your code appears in your account when your purchase is confirmed.</p>
          </article>
          <article className="en-dark-proof">
            <div>
              <h3>One code. Your devices.</h3>
              <p>Daily connects one device. Weekly and Monthly connect two with the same code.</p>
            </div>
            <span>
              <Ticket size={18} />
              <b>One coupon</b>
              <small>Up to 2 devices</small>
            </span>
          </article>
        </div>
      </section>
      <section className="en-products en-container" id="products">
        <div className="en-section-heading">
          <span className="en-kicker">MADE FOR YOUR EVERYDAY</span>
          <h2>
            Everything you need.
            <br />
            One place to stay connected.
          </h2>
        </div>
        <div className="en-product-grid">
          <a className="en-product-card" href="#plans">
            <div className="en-feature-visual en-duration-visual">
              <span>
                <Clock3 size={20} />
                <b>24h</b>
                <small>Daily</small>
              </span>
              <span>
                <Clock3 size={20} />
                <b>7 days</b>
                <small>Weekly</small>
              </span>
              <span>
                <Clock3 size={20} />
                <b>30 days</b>
                <small>Monthly</small>
              </span>
            </div>
            <div>
              <span className="en-kicker">UNLIMITED DATA</span>
              <h3>A plan for your pace</h3>
              <p>Choose a day, a week or a month of unlimited data. Your time, your choice.</p>
            </div>
            <ArrowUpRight className="en-card-arrow" size={19} />
          </a>
          <a className="en-product-card" href="/coupons">
            <div className="en-feature-visual">
              <div className="en-coupon-preview">
                <span>
                  <Ticket size={15} /> YOUR DEVICE COUPON <b>Ready</b>
                </span>
                <strong>
                  ESH••••••1234 <Copy size={16} />
                </strong>
                <small>One code · Your plan's device allowance</small>
              </div>
            </div>
            <div>
              <span className="en-kicker">SIMPLE COUPONS</span>
              <h3>Your connection starts with a code</h3>
              <p>Find your coupon in your account and claim it on the device you want to connect.</p>
            </div>
            <ArrowUpRight className="en-card-arrow" size={19} />
          </a>
          <a className="en-product-card" href="/wallet">
            <div className="en-feature-visual">
              <div className="en-topup-preview">
                <span>
                  <Check size={17} />
                </span>
                <div>
                  <b>Wallet funded</b>
                  <small>Ready for your next plan</small>
                </div>
                <strong>+₦2,500</strong>
              </div>
            </div>
            <div>
              <span className="en-kicker">YOUR WALLET</span>
              <h3>Top up now. Choose a plan later.</h3>
              <p>
                Pay in Naira through secure checkout. Your verified deposit goes straight to your wallet.
              </p>
            </div>
            <ArrowUpRight className="en-card-arrow" size={19} />
          </a>
          <a className="en-product-card" href="/devices">
            <div className="en-feature-visual">
              <div className="en-devices-preview">
                <div>
                  <Laptop size={18} />
                  <b>Your laptop</b>
                  <span>Device 1</span>
                </div>
                <div>
                  <Smartphone size={18} />
                  <b>Your phone</b>
                  <span>Device 2</span>
                </div>
              </div>
            </div>
            <div>
              <span className="en-kicker">YOUR DEVICES</span>
              <h3>A little room for both</h3>
              <p>
                Weekly and Monthly include two device slots. Keep track of your devices and plan expiry.
              </p>
            </div>
            <ArrowUpRight className="en-card-arrow" size={19} />
          </a>
        </div>
      </section>
      <section className="en-plans en-container" id="plans">
        <div className="en-section-heading">
          <span className="en-kicker">CLEAR PRICES. UNLIMITED DATA.</span>
          <h2>
            Choose how long
            <br />
            you stay connected.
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
      <section className="en-uses" id="uses">
        <div className="en-container">
          <span className="en-kicker">YOUR CONNECTION, YOUR WAY</span>
          <h2>Made for the way you live.</h2>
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
              <ol className="en-use-steps">
                {item.steps.map((step, j) => (
                  <li key={step}>
                    <span>{j + 1}</span>
                    <div>
                      <b>{step}</b>
                      <small>
                        {
                          [
                            "Start with your Eshiet account",
                            "Choose what works for you",
                            "Everything stays in your dashboard",
                          ][j]
                        }
                      </small>
                    </div>
                    <Check size={17} />
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>
      <section className="en-faq en-container" id="faq">
        <h2>Frequently asked questions</h2>
        <div>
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
        <p>
          Still have a question? Visit our <a href="/help">help centre</a>.
        </p>
      </section>
      <footer className="en-footer">
        <div className="en-container">
          <div className="en-footer-cta">
            <h2>
              Your next connection
              <br />
              starts here.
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
          <div className="en-footer-bottom">
            <span>© {new Date().getFullYear()} Eshiet Network</span>
            <span>Stay connected to what matters.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
