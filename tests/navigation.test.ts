import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Shell } from "../src/ui.js";
import { MobileWallet } from "../src/product-ui.js";

test("home has no navigation and the welcome avatar opens profile", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      Shell,
      { title: "Wallet", hideTitle: true, hideNavigation: true, className: "dashboard-page", children: null },
      React.createElement(MobileWallet, { name: "Kingsley Peter", balance: 350000, frozen: false, entries: [] }),
    ),
  );
  assert.match(html, /class="wallet-person" href="\/profile"/);
  assert.doesNotMatch(html, /aria-label="Account"|aria-label="Desktop account"/);
});

test("other screens have no bottom navigation or marketplace and order sidebar links", () => {
  const html = renderToStaticMarkup(React.createElement(Shell, { title: "Profile", active: "Profile", children: null }, "Profile"));
  assert.doesNotMatch(html, /aria-label="Account"|href="\/marketplace"|href="\/orders"/);
  assert.match(html, /href="\/dashboard"/);
});
