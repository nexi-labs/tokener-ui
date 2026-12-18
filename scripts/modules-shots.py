"""Screenshots of Platform Administration > Feature Flags > Product visibility against the real routes (platform organisation = the dev organisation), and what a customer sees.
Start the dev server and the console as in scripts/agentos-live-shots.py. Run:  BASE=http://localhost:3111 DST=/tmp/live python3 scripts/modules-shots.py"""
import os
from playwright.sync_api import sync_playwright
BASE = os.environ.get("BASE", "http://localhost:3111"); DST = os.environ.get("DST", "/tmp/live") + "/"
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 1600, "height": 1000}, device_scale_factor=1.5)
    c.set_default_navigation_timeout(180000); c.set_default_timeout(30000)
    c.add_init_script("try{localStorage.setItem('tok.tour.off','1');localStorage.setItem('tok.stories.off','1')}catch(e){}")
    pg = c.new_page()
    def save(n): pg.screenshot(path=f"{DST}{n}.png"); print("saved", n, flush=True)
    def go(path, wait=1800): pg.goto(BASE + path, wait_until="networkidle"); pg.wait_for_timeout(wait)
    def role(r): pg.evaluate(f"localStorage.setItem('tokener.role','{r}')")
    go("/dashboard"); role("operator")
    go("/feature-flags"); save("flags-default")
    pg.get_by_role("switch", name="Agents feature of Agent OS").click(); pg.wait_for_timeout(500); save("flags-impact-off")
    pg.get_by_role("button", name="Switch off anyway").click(); pg.wait_for_timeout(1200); save("flags-unavailable")
    go("/agents/traces"); save("flags-gate-operator")
    # a customer (org admin) sees the same sidebar without the switched-off pages, and no way to switch them on
    role("org_admin"); go("/agents/traces"); save("flags-gate-customer")
    go("/feature-flags"); save("flags-customer-blocked")
    # put it back
    role("operator"); go("/feature-flags")
    pg.get_by_role("button", name="Switch all on").click(); pg.wait_for_timeout(1200); role("org_admin")
    b.close()
