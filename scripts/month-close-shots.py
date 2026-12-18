"""Screenshots of Month Close against the real routes of the dev server (which seeds one closed and one open customer).
Run:  BASE=http://localhost:3111 DST=/tmp/live python3 scripts/month-close-shots.py"""
import os
from playwright.sync_api import sync_playwright
BASE = os.environ.get("BASE", "http://localhost:3111"); DST = os.environ.get("DST", "/tmp/live") + "/"
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 1500, "height": 1000}, device_scale_factor=1.5)
    c.set_default_navigation_timeout(180000); c.set_default_timeout(30000)
    c.add_init_script("try{localStorage.setItem('tok.tour.off','1');localStorage.setItem('tok.stories.off','1')}catch(e){}")
    pg = c.new_page()
    def save(n, full=False): pg.screenshot(path=f"{DST}{n}.png", full_page=full); print("saved", n, flush=True)
    pg.goto(BASE + "/dashboard", wait_until="networkidle"); pg.evaluate("localStorage.setItem('tokener.role','operator')")
    pg.goto(BASE + "/platform/month-close", wait_until="networkidle"); pg.wait_for_timeout(1500); save("close-before")
    pg.get_by_role("button", name="Close November 2026").first.click(); pg.wait_for_timeout(500)
    pg.get_by_role("textbox").last.fill("2026-11"); pg.wait_for_timeout(300); save("close-confirm")
    pg.get_by_role("button", name="Close the month").click(); pg.wait_for_timeout(2000); save("close-result", True)
    b.close()
