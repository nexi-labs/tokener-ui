"""Screenshots of the Price Catalogue against the real routes of the dev server (which seeds example prices and one draft by another person).
Start the dev server and the console as in scripts/agentos-live-shots.py. Run:  BASE=http://localhost:3111 DST=/tmp/live python3 scripts/pricing-shots.py"""
import os, datetime
from playwright.sync_api import sync_playwright
BASE = os.environ.get("BASE", "http://localhost:3111"); DST = os.environ.get("DST", "/tmp/live") + "/"
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 1500, "height": 1000}, device_scale_factor=1.5)
    c.set_default_navigation_timeout(180000); c.set_default_timeout(30000)
    c.add_init_script("try{localStorage.setItem('tok.tour.off','1');localStorage.setItem('tok.stories.off','1')}catch(e){}")
    pg = c.new_page()
    def save(n, full=False): pg.screenshot(path=f"{DST}{n}.png", full_page=full); print("saved", n, flush=True)
    def go(path, wait=1800): pg.goto(BASE + path, wait_until="networkidle"); pg.wait_for_timeout(wait)
    def role(r): pg.evaluate(f"localStorage.setItem('tokener.role','{r}')")
    def row(text): return pg.locator("tr", has_text=text).first
    go("/dashboard"); role("operator")
    go("/platform/pricing"); save("price-list", True)
    # a new price for document pages, with a second tier and the live cost preview
    row("Document pages processed").get_by_role("button", name="Change price").click(); pg.wait_for_timeout(700)
    inputs = pg.locator("input[inputmode='decimal']")
    inputs.first.fill("0.015")
    pg.get_by_role("button", name="Add a tier").click(); pg.wait_for_timeout(300)
    pg.locator("input[placeholder='100,000']").first.fill("50000")
    inputs = pg.locator("input[inputmode='decimal']"); inputs.nth(0).fill("0.02"); inputs.nth(1).fill("0.012")
    pg.get_by_label("Why (optional)").fill("Volume tier for large customers")
    pg.wait_for_timeout(400); save("price-editor")
    pg.get_by_role("button", name="Save as draft").click(); pg.wait_for_timeout(1500); save("price-draft-saved")
    pg.get_by_role("button", name="Done").click() if pg.get_by_role("button", name="Done").count() else None
    pg.wait_for_timeout(1500); save("price-review", True)
    # the person who drafted a price cannot publish it
    # (the console shows no Publish button on a draft you wrote; the service refuses it too, which the route checks cover)
    save("price-two-person")
    # another person's draft can be published
    pg.locator("div.divide-y > div", has_text="Agent runs").get_by_role("button", name="Publish").click(); pg.wait_for_timeout(600); save("price-publish-confirm")
    pg.get_by_role("button", name="Publish", exact=True).last.click(); pg.wait_for_timeout(1800); save("price-published", True)
    row("Agent runs").get_by_role("button", name="History").click(); pg.wait_for_timeout(800); save("price-history")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
    # the price list on a later date, and the calculator
    d = (datetime.date.today() + datetime.timedelta(days=20)).isoformat()
    pg.locator("input[type='date']").first.fill(d); pg.wait_for_timeout(1500); save("price-on-date", True)
    pg.locator("input[type='date']").first.fill(""); pg.wait_for_timeout(800)
    sel = pg.locator("select").first; sel.select_option(label="Gateway requests")
    pg.get_by_role("button", name="Work it out").click(); pg.wait_for_timeout(1200)
    pg.get_by_text("Price calculator").scroll_into_view_if_needed(); save("price-calculator")
    row("Streaming throughput").get_by_role("button", name="Set a price").click(); pg.wait_for_timeout(800); save("price-set-first")
    b.close()
