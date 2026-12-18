"""Screenshots of the marketing Pricing page (usage prices from the catalogue) and the Public column of the Price Catalogue.
Run:  BASE=http://localhost:3111 DST=/tmp/live python3 scripts/public-pricing-shots.py"""
import os
from playwright.sync_api import sync_playwright
BASE = os.environ.get("BASE", "http://localhost:3111"); DST = os.environ.get("DST", "/tmp/live") + "/"
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 1440, "height": 1000}, device_scale_factor=1.5)
    c.set_default_navigation_timeout(180000); c.set_default_timeout(30000)
    pg = c.new_page()
    pg.goto(BASE + "/pricing", wait_until="networkidle"); pg.wait_for_timeout(1500)
    pg.locator("text=What each thing costs.").scroll_into_view_if_needed(); pg.wait_for_timeout(300)
    el = pg.locator("section", has_text="What each thing costs.").first
    el.screenshot(path=DST + "pricing-site-usage.png"); print("saved pricing-site-usage", flush=True)
    pg.goto(BASE + "/dashboard", wait_until="networkidle"); pg.evaluate("localStorage.setItem('tokener.role','operator')")
    pg.goto(BASE + "/platform/pricing", wait_until="networkidle"); pg.wait_for_timeout(2000)
    pg.screenshot(path=DST + "pricing-console-public.png", full_page=True); print("saved pricing-console-public", flush=True)
    b.close()
