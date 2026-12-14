import type { Plan } from "./core.js";
import { money } from "./core.js";

export function Home({ offers }: { offers: Plan[] }) {
  return (
    <>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Eshiet Network home">
          <span className="mark">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>
            Eshiet <small>NETWORK</small>
          </span>
        </a>
        <nav>
          <a href="#plans">Plans</a>
          <a href="#how">How it works</a>
          <a href="/login">Log in</a>
          <a className="button compact" href="/register">
            Get connected
          </a>
        </nav>
      </header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">COMMUNITY WI-FI, BUILT AROUND YOU</p>
            <h1>
              Stay connected.
              <br />
              <em>Keep moving.</em>
            </h1>
            <p className="lede">
              Fast, dependable internet access for your everyday life. Choose a plan, claim your coupon,
              and explore the Wi-Fi simulator.
            </p>
            <div className="actions">
              <a className="button" href="#plans">
                View plans <span>↗</span>
              </a>
              <a className="text-link" href="#how">
                See how it works <span>→</span>
              </a>
            </div>
            <div className="proof">
              <span className="avatars" aria-hidden="true">
                ● ● ●
              </span>
              <span>Simple access for your community</span>
            </div>
          </div>
          <div className="hero-art">
            <div className="orb orb-one" />
            <div className="orb orb-two" />
            <div className="signal">◌</div>
            <div className="device">
              <span>ESH</span>
              <b>CONNECTED</b>
              <div className="bars">
                <i />
                <i />
                <i />
                <i />
              </div>
            </div>
          </div>
        </section>
        <section className="ticker">
          <span>UNLIMITED DATA</span>
          <b>•</b>
          <span>SHARED PLAN SPEED</span>
          <b>•</b>
          <span>NO HIDDEN SURPRISES</span>
          <b>•</b>
          <span>COMMUNITY FIRST</span>
        </section>
        <section className="section" id="how">
          <div className="section-heading">
            <p className="eyebrow">HOW IT WORKS</p>
            <h2>
              Everything you need
              <br />
              <em>to get online.</em>
            </h2>
          </div>
          <div className="steps">
            <article>
              <span>01</span>
              <h3>Create your account</h3>
              <p>
                Register with your name, phone and email. Your account keeps your access safe and easy to
                manage.
              </p>
            </article>
            <article>
              <span>02</span>
              <h3>Choose your plan</h3>
              <p>
                Pay securely with Kora or use your Eshiet wallet. Your subscription starts after payment
                is verified.
              </p>
            </article>
            <article>
              <span>03</span>
              <h3>Claim and connect</h3>
              <p>
                Enter your coupon from the device you want to use. Our gateway takes care of the rest.
              </p>
            </article>
          </div>
        </section>
        <section className="pricing section" id="plans">
          <div className="section-heading row">
            <div>
              <p className="eyebrow">SIMPLE PLANS</p>
              <h2>
                Pick your <em>pace.</em>
              </h2>
            </div>
            <p>
              Unlimited data on every plan.
              <br />
              Your coupon stays on your dashboard.
            </p>
          </div>
          <div className="plan-grid">
            {offers.map((plan, i) => (
              <article className={`plan ${i === 1 ? "featured" : ""}`} key={plan.id}>
                {i === 1 && <span className="popular">MOST POPULAR</span>}
                <p className="plan-name">{plan.name}</p>
                <h3>
                  {money(plan.price)}
                  <small> / {plan.days === 1 ? "day" : `${plan.days} days`}</small>
                </h3>
                <p>
                  Up to <strong>{plan.mbps} Mbps</strong> shared across your active device
                  {plan.coupons > 1 ? "s" : ""}.
                </p>
                <ul>
                  <li>
                    {plan.coupons} {plan.coupons === 1 ? "coupon" : "coupons"}
                  </li>
                  <li>Unlimited data</li>
                  <li>Dashboard access</li>
                </ul>
                <a className={i === 1 ? "button" : "button outline"} href="/register">
                  Choose {plan.name} <span>↗</span>
                </a>
              </article>
            ))}
          </div>
        </section>
        <section className="cta">
          <div>
            <p className="eyebrow">YOUR NEXT CONNECTION</p>
            <h2>
              Good internet should
              <br />
              <em>feel effortless.</em>
            </h2>
          </div>
          <a className="button light" href="/register">
            Create your account <span>↗</span>
          </a>
        </section>
      </main>
      <footer>
        <a href="/support">Help and contact</a>
        <a href="/terms">Terms and privacy</a>
        <a className="brand" href="/">
          <span className="mark">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>
            Eshiet <small>NETWORK</small>
          </span>
        </a>
        <span>© 2026 Eshiet Network</span>
        <span>
          Marketplace <small>coming soon</small>
        </span>
      </footer>
    </>
  );
}
