import { ArrowRight, Search, Store } from "lucide-react";
import { current } from "./access.js";
import { page, type App } from "./http.js";
import { Shell } from "./ui.js";

const products = [
  { name: "Gentle body wash", category: "Bath & body", price: "₦4,500", image: "wash" },
  { name: "Everyday cotton tee", category: "Fashion", price: "₦6,800", image: "shirt" },
  { name: "Handmade soap set", category: "Bath & body", price: "₦3,200", image: "soap" },
  { name: "Canvas tote bag", category: "Accessories", price: "₦5,900", image: "tote" },
];
const categories = ["All", "Bath & body", "Fashion", "Accessories"];

export function MarketplaceScreen({ q = "", category = "All" }: { q?: string; category?: string }) {
  const visible = products.filter((product) =>
    (category === "All" || product.category === category) &&
    `${product.name} ${product.category}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <Shell title="Marketplace" active="Marketplace" className="marketplace-page">
      <form className="market-search" action="/marketplace" method="get">
        <Search aria-hidden size={20} />
        <input name="q" type="search" placeholder="Search products" aria-label="Search products" defaultValue={q} />
        {category !== "All" && <input type="hidden" name="category" value={category} />}
        <button type="submit">Search</button>
      </form>
      <section className="market-intro" aria-labelledby="market-intro-title">
        <div>
          <span>LOCAL MARKETPLACE</span>
          <h2 id="market-intro-title">Find something nearby.</h2>
          <p>Explore everyday products from sellers in the Eshiet community.</p>
          <a href="#market-products">Browse products <ArrowRight aria-hidden size={16} /></a>
        </div>
      </section>
      <section className="market-categories" aria-label="Product categories">
        <div className="market-section-heading"><h2>Categories</h2></div>
        <nav aria-label="Filter products by category">
          {categories.map((item) => (
            <a
              key={item}
              href={`/marketplace?category=${encodeURIComponent(item)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              aria-current={category === item ? "page" : undefined}
            >{item}</a>
          ))}
        </nav>
      </section>
      <section id="market-products" className="market-products" aria-labelledby="market-products-title">
        <div className="market-section-heading">
          <div><h2 id="market-products-title">Explore products</h2><p>Sample listings for the marketplace preview</p></div>
          <span>{visible.length} items</span>
        </div>
        {visible.length ? (
          <div className="market-product-grid">
            {visible.map((product) => (
              <article className="market-product" key={product.name}>
                <div className={`market-product-image market-image-${product.image}`} role="img" aria-label={product.name} />
                <div className="market-product-copy">
                  <span>{product.category}</span>
                  <h3>{product.name}</h3>
                  <strong>{product.price}</strong>
                </div>
              </article>
            ))}
          </div>
        ) : <p className="market-no-results">No sample products match that search.</p>}
        <p className="market-disclaimer">These are sample listings. Ordering and vendor sign-up are not open yet.</p>
      </section>
    </Shell>
  );
}

export function comingSoonRoutes(app: App) {
  app.get("/marketplace", async (req, res) => {
    if (!(await current(req))) return res.redirect("/login");
    const query = req.query as { q?: unknown; category?: unknown };
    const q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
    const category = typeof query.category === "string" && categories.includes(query.category)
      ? query.category
      : "All";
    return page(res, <MarketplaceScreen q={q} category={category} />, "Marketplace", ["/assets/marketplace.css"]);
  });

  app.get("/coming-soon", async (req, res) => {
    if (!(await current(req))) return res.redirect("/login");
    return page(
      res,
      <Shell title="Marketplace" active="Marketplace">
        <section className="empty-state marketplace-soon">
          <span className="empty-icon"><Store aria-hidden size={40} /></span>
          <p className="eyebrow">SOMETHING GOOD IS ON THE WAY</p>
          <h2>Coming soon</h2>
          <p>A new place to discover and shop for products.<br />We're getting things ready for you.</p>
          <a className="button" href="/dashboard">Back to home</a>
        </section>
      </Shell>,
      "Marketplace · Coming soon",
    );
  });
}
