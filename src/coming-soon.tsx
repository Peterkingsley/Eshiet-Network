import { Store } from "lucide-react";
import { current } from "./access.js";
import { page, type App } from "./http.js";
import { Shell } from "./ui.js";
export function comingSoonRoutes(app: App) {
  for (const path of ["/marketplace", "/coming-soon"])
    app.get(path, async (req, res) => {
      if (!(await current(req))) return res.redirect("/login");
      return page(
        res,
        <Shell title="Marketplace" active="Marketplace">
          <section className="empty-state marketplace-soon">
            <span className="empty-icon">
              <Store aria-hidden size={40} />
            </span>
            <p className="eyebrow">SOMETHING GOOD IS ON THE WAY</p>
            <h2>Coming soon</h2>
            <p>
              A new place to discover and shop for products.
              <br />
              We're getting things ready for you.
            </p>
            <a className="button" href="/dashboard">
              Back to home
            </a>
          </section>
        </Shell>,
        "Marketplace · Coming soon",
      );
    });
}
