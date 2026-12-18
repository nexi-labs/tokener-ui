"""Screenshots of Platform Usage against the real routes of the dev server (which seeds example usage). Start the dev server and the console as in scripts/agentos-live-shots.py.
Run:  BASE=http://localhost:3111 DST=/tmp/live python3 scripts/usage-shots.py"""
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
    def go(path, wait=2000): pg.goto(BASE + path, wait_until="networkidle"); pg.wait_for_timeout(wait)
    def role(r): pg.evaluate(f"localStorage.setItem('tokener.role','{r}')")
    go("/dashboard"); role("org_admin")
    go("/billing/usage"); save("usage-open", True)
    pg.locator("tr", has_text="Agent runs").first.click(); pg.wait_for_timeout(500); save("usage-detail", True)
    pg.locator("tr", has_text="Observability").first.click(); pg.wait_for_timeout(300)
    pg.locator("select").first.select_option(index=1); pg.wait_for_timeout(1800)
    pg.locator("tr", has_text="Gateway requests").first.click(); pg.wait_for_timeout(500); save("usage-closed-month", True)
    pg.locator("select").first.select_option(index=5); pg.wait_for_timeout(1500); save("usage-empty")
    b.close()
