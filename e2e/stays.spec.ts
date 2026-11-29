import { expect, test } from "@playwright/test";

const HOUSES = [
  {
    slug: "oak-hill",
    name: "An Oak Hill Home",
    airbnbTitle: "Cozy 3BR Oak Hill Retreat • Fireplace • Fast Wi-Fi",
    airbnb: "https://www.airbnb.com/rooms/1598934202273477463",
  },
  {
    slug: "south-austin",
    name: "South Austin Stay",
    airbnbTitle: "Fast WiFi |Garage| Yard | 3BR • 5 Beds • Sleeps 8+",
    airbnb: "https://www.airbnb.com/rooms/1655329029936239948",
  },
  {
    slug: "fire-side",
    name: "Fire Side Home",
    airbnbTitle: "Spacious 3BR Home • Near Radio Coffee • Fast Wi-Fi",
    airbnb: "https://www.airbnb.com/rooms/1598953749522814358",
  },
];

test.describe("property pages", () => {
  for (const house of HOUSES) {
    test(`/stays/${house.slug} renders ${house.name} with its booking panel`, async ({
      page,
    }) => {
      await page.goto(`/stays/${house.slug}`);

      await expect(page).toHaveTitle(`${house.name} · The Austin Collection`);
      await expect(
        page.getByRole("heading", { level: 1, name: house.name }),
      ).toBeVisible();
      // The Airbnb listing title sits under the name, as a subtitle.
      await expect(
        page.getByRole("heading", { level: 1 }).locator("+ p"),
      ).toHaveText(`On Airbnb: ${house.airbnbTitle}`);
      await expect(
        page.getByRole("link", { name: "Back to all stays" }),
      ).toHaveAttribute("href", "/#stays");

      // Booking panel: the widget stub names the house, the Airbnb link is secondary.
      const panel = page.locator("#book");
      await expect(
        panel.getByRole("heading", { level: 2, name: "Book direct" }),
      ).toBeVisible();
      await expect(panel.getByTestId("hospitable-stub")).toContainText(
        house.name,
      );
      await expect(panel).toContainText(
        "Same calendar as Airbnb, no platform fee",
      );
      const airbnb = panel.getByRole("link", { name: "Or view on Airbnb" });
      await expect(airbnb).toHaveAttribute("href", house.airbnb);
      await expect(airbnb).toHaveAttribute("target", "_blank");
      await expect(airbnb).toHaveAttribute("rel", "noopener noreferrer");

      // The other two houses, never this one.
      const others = page.getByRole("navigation", { name: "Other homes" });
      for (const other of HOUSES.filter((h) => h.slug !== house.slug)) {
        await expect(
          others.getByRole("link", { name: other.name }),
        ).toHaveAttribute("href", `/stays/${other.slug}`);
      }
      await expect(others.getByRole("link", { name: house.name })).toHaveCount(
        0,
      );
    });
  }

  test("South Austin Stay's gallery has no stairs photo", async ({ page }) => {
    await page.goto("/stays/south-austin");
    const gallery = page.getByTestId("gallery");
    await expect(gallery.getByRole("img", { name: "Stairs" })).toHaveCount(0);
    // Hero plus 37 gallery photos.
    await expect(gallery.getByRole("img")).toHaveCount(38);
  });

  test("the gallery is a carousel that opens every photo in a pop-up", async ({
    page,
  }) => {
    await page.goto("/stays/fire-side");
    const gallery = page.getByTestId("gallery");
    const counter = gallery.getByTestId("gallery-counter");

    // Chevrons step through the carousel and wrap at the ends.
    await expect(counter).toContainText("01 / 31");
    await gallery.getByRole("button", { name: "Next photo" }).click();
    await expect(counter).toContainText("02 / 31");
    await gallery.getByRole("button", { name: "Previous photo" }).click();
    await gallery.getByRole("button", { name: "Previous photo" }).click();
    await expect(counter).toContainText("31 / 31");
    await gallery.getByRole("button", { name: "Next photo" }).click();
    await expect(counter).toContainText("01 / 31");

    // "Show all" opens the pop-up with every photo; the exit button closes it.
    const popup = page.getByTestId("all-photos");
    await gallery.getByRole("button", { name: "Show all 31 photos" }).click();
    await expect(popup).toBeVisible();
    await expect(popup.getByRole("img")).toHaveCount(31);
    await popup.getByRole("button", { name: "Close" }).click();
    await expect(popup).toHaveCount(0);

    // Clicking the grey area around the photos closes it too, and so does Escape.
    await gallery.getByRole("button", { name: "Show all 31 photos" }).click();
    await expect(popup).toBeVisible();
    await popup.click({ position: { x: 5, y: 300 } });
    await expect(popup).toHaveCount(0);
    await gallery.getByRole("button", { name: "Show all 31 photos" }).click();
    await page.keyboard.press("Escape");
    await expect(popup).toHaveCount(0);

    // The pop-up opens at the photo the carousel was on, and closing it hands
    // focus back to the button that opened it (by button and by Escape).
    await gallery.getByRole("button", { name: "Next photo" }).click();
    await gallery.getByRole("button", { name: "Next photo" }).click();
    await expect(counter).toContainText("03 / 31");
    const showAll = gallery.getByRole("button", { name: "Show all 31 photos" });
    await showAll.click();
    await expect(popup.locator('[data-photo-index="2"]')).toBeInViewport();
    await expect(popup.locator('[data-photo-index="0"]')).not.toBeInViewport();
    await popup.getByRole("button", { name: "Close" }).click();
    await expect(showAll).toBeFocused();
    await showAll.click();
    await page.keyboard.press("Escape");
    await expect(showAll).toBeFocused();

    // Clicking the photo itself opens the pop-up too.
    await gallery
      .getByRole("button", { name: "Open all photos" })
      .first()
      .click();
    await expect(popup).toBeVisible();
  });

  test("shows the gallery, the spec strip, and the guest quotes", async ({
    page,
  }) => {
    await page.goto("/stays/fire-side");

    // Hero plus the 30 gallery photos listed for fire-side in content/photos.ts.
    await expect(page.getByTestId("gallery").getByRole("img")).toHaveCount(31);

    const specs = page.getByRole("list", { name: "Key facts" });
    await expect(specs).toContainText("Sleeps 8");
    await expect(specs).toContainText("2.5 bath");
    // Minimum nights is not shown (the booking calendar enforces it per date).
    await expect(specs).not.toContainText("min");
    // No rate placeholder: the strip shows a rate only once one is set.
    await expect(specs).not.toContainText("t.b.c.");
    await expect(specs).not.toContainText("rate");

    await expect(
      page
        .getByRole("list", { name: "Amenities" })
        .or(page.getByRole("heading", { name: "Amenities" })),
    ).toBeVisible();
    await expect(page.getByText("fire pit", { exact: true })).toBeVisible();

    // This house's three Airbnb quotes, each with the guest's name and month.
    const quotes = page.getByTestId("guest-quotes");
    await expect(
      quotes.getByRole("heading", { level: 2, name: "What guests say" }),
    ).toBeVisible();
    await expect(quotes.locator("blockquote")).toHaveCount(3);
    // The same slideshow as the home page: one review showing, chevrons step.
    const current = quotes.locator("li[data-current]");
    await expect(current).toHaveCount(1);
    await expect(current.locator("figcaption")).toContainText("Alexander");
    await expect(quotes.getByTestId("review-counter")).toHaveText("01 / 03");
    await quotes.getByRole("button", { name: "Next review" }).click();
    await expect(quotes.getByTestId("review-counter")).toHaveText("02 / 03");
    await expect(current.locator("figcaption")).not.toContainText("Alexander");
  });

  test("shows every practicals row with the booking FAQ, and the map with this house highlighted", async ({
    page,
  }) => {
    await page.goto("/stays/south-austin");

    const section = page.locator("section#practicals");
    await expect(
      section.getByRole("heading", { level: 2, name: "Practicals" }),
    ).toBeVisible();
    const practicals = section.getByTestId("practicals");
    for (const term of [
      "Check-in",
      "Check-out",
      "Cleaning",
      "Pets",
      "Cancellation",
      "Questions",
    ]) {
      await expect(
        practicals.locator("dt", { hasText: new RegExp(`^${term}$`) }),
      ).toHaveCount(1);
    }
    const faq = practicals.getByTestId("practicals-faq");
    await expect(
      faq.getByRole("heading", { level: 3, name: "Booking direct" }),
    ).toBeVisible();
    // Only the cancellation question for now: payment is held back until
    // the hosts write it, and the security deposit question is gone.
    await expect(faq.locator("dt")).toHaveCount(1);
    await expect(faq).toContainText(
      "What is the cancellation policy for direct bookings?",
    );
    await expect(section).not.toContainText(/deposit/i);
    await expect(section).not.toContainText("How does payment work");

    // Confirmed wording, and nothing left marked "to confirm".
    for (const text of [
      "Early check-in from 2:00 pm is $50, on request, and only when the calendar allows.",
      "By 10:00 am. Late check-out to 1:00 pm is $50, on request, and only when the calendar allows.",
      "Welcome. Pet fee per stay, shown at booking.",
      "Full refund up to 14 days before arrival; 50% up to 7 days.",
    ]) {
      await expect(section).toContainText(text);
    }
    await expect(section).not.toContainText(/to confirm/i);
    await expect(section.locator("[data-tbc]")).toHaveCount(0);

    const map = page.getByTestId("city-map");
    await expect(map.locator("[data-map-pin]")).toHaveCount(3);
    await expect(
      map.locator("[data-map-pin][data-highlighted]"),
    ).toHaveAttribute("data-map-pin", "south-austin");
    await expect(map).toContainText("South Austin · this home");
  });

  test("the booking column is sticky on wide screens and stacks on phones", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto("/stays/oak-hill");
    const position = () =>
      page.locator("#book").evaluate((el) => getComputedStyle(el).position);
    await expect.poll(position).toBe("sticky");

    await page.setViewportSize({ width: 375, height: 812 });
    await expect.poll(position).toBe("static");
    // The narrow layout offers a jump to the panel instead.
    await expect(
      page.getByRole("main").getByRole("link", { name: "Book direct" }),
    ).toHaveAttribute("href", "#book");
  });

  // `/stays/nope` gets its 404 status from the slug check in proxy.ts (the
  // route's fallback shell would otherwise answer 200); `/does-not-exist` is
  // Next's own not-found path. Both must render the full branded shell.
  for (const path of ["/stays/nope", "/does-not-exist"]) {
    test(`${path} renders the branded 404 with status 404`, async ({
      page,
    }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await expect(page).toHaveTitle("Page not found · The Austin Collection");
      await expect(
        page.getByRole("heading", { level: 1, name: /isn.t one of ours/ }),
      ).toBeVisible();
      await expect(page.getByRole("banner")).toBeVisible();
      await expect(page.getByRole("contentinfo")).toBeVisible();
      await expect(
        page.getByRole("main").getByRole("link", { name: "Back to the homes" }),
      ).toHaveAttribute("href", "/");
    });
  }

  test("lists walkable area picks first under Near this home", async ({
    page,
  }) => {
    // The South Austin houses have picks within walking distance.
    await page.goto("/stays/south-austin");
    const items = page.getByTestId("nearby-picks").locator("li");
    await expect(items.first()).toContainText(/\d+ min walk/);
    // Once the walks end, no later item is a walk.
    const texts = await items.allTextContents();
    const firstDrive = texts.findIndex((t) => !/min walk/.test(t));
    if (firstDrive !== -1) {
      for (const t of texts.slice(firstDrive))
        expect(t).not.toMatch(/min walk/);
    }
  });

  test("lists the closest area picks with this house's drive time and links to /area", async ({
    page,
  }) => {
    await page.goto("/stays/oak-hill");
    const nearby = page.getByTestId("nearby-picks");
    await expect(
      nearby.getByRole("heading", { level: 2, name: "Near this home" }),
    ).toBeVisible();
    const items = nearby.locator("li");
    await expect(items).toHaveCount(3);
    // Each pick links to its entry on the guide page, sorted for this house,
    // and shows this house's drive time (a number, or the t.b.c. gap).
    for (const item of await items.all()) {
      await expect(
        item.locator('a[href^="/area?house=oak-hill#"]'),
      ).toHaveCount(1);
      await expect(item).toContainText(
        /\d+ min (drive|walk)|drive time t\.b\.c\./,
      );
    }
    await expect(
      nearby.getByRole("link", { name: /full area guide/ }),
    ).toHaveAttribute("href", "/area?house=oak-hill");
  });

  test("sections stack as Book direct, practicals, reviews, map, nearby on narrow screens", async ({
    page,
  }) => {
    const sections = {
      home: "section[aria-labelledby=house-heading]",
      amenities: "section[aria-labelledby=amenities-heading]",
      book: "section#book",
      practicals: "section#practicals",
      reviews: "section[aria-labelledby=quotes-heading]",
      map: "section[aria-labelledby=map-heading]",
      nearby: "section[aria-labelledby=nearby-heading]",
    };
    const visualOrder = async () => {
      const tops = await Promise.all(
        Object.entries(sections).map(async ([name, selector]) => {
          const box = await page.locator(selector).boundingBox();
          return [name, box?.y ?? Number.NaN] as const;
        }),
      );
      return tops.sort((a, b) => a[1] - b[1]).map(([name]) => name);
    };

    // Stacked, below lg: the DOM order is the reading order.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/stays/oak-hill");
    const stacked = [
      "home",
      "amenities",
      "book",
      "practicals",
      "reviews",
      "map",
      "nearby",
    ];
    expect(await visualOrder()).toEqual(stacked);

    // Two columns from lg: the left column keeps reviews above practicals,
    // and the booking panel sits beside the copy, level with the top.
    await page.setViewportSize({ width: 1280, height: 900 });
    const left = (await visualOrder()).filter((name) => name !== "book");
    expect(left).toEqual([
      "home",
      "amenities",
      "reviews",
      "practicals",
      "map",
      "nearby",
    ]);
    const book = await page.locator(sections.book).boundingBox();
    const home = await page.locator(sections.home).boundingBox();
    expect(book && home && book.x > home.x + home.width).toBe(true);
    expect(Math.abs((book?.y ?? 0) - (home?.y ?? 0))).toBeLessThan(2);
  });
});
