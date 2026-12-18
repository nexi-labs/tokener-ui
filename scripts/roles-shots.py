"""Screenshots of Roles and permissions against the real routes: templates for AI and ML roles, making a role, and its permissions.
Start the dev server and the console as in scripts/agentos-live-shots.py (restart the dev server before a second run, the roles are kept in memory).
Run:  BASE=http://localhost:3111 DST=/tmp/live python3 scripts/roles-shots.py"""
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
    def go(path, wait=2200): pg.goto(BASE + path, wait_until="networkidle"); pg.wait_for_timeout(wait)
    go("/org-roles"); save("roles-templates")
    pg.get_by_test_id("role-templates").get_by_role("button", name="AI engineer").click(); pg.wait_for_timeout(700); save("roles-editor")
    pg.get_by_role("button", name="Create role").click(); pg.wait_for_timeout(1500)
    pg.get_by_test_id("role-templates").get_by_role("button", name="ML engineer").click(); pg.wait_for_timeout(500)
    pg.get_by_role("button", name="Create role").click(); pg.wait_for_timeout(1500); save("roles-created")
    pg.reload(wait_until="networkidle"); pg.wait_for_timeout(2200); pg.get_by_role("button", name="AI engineer").first.click(); pg.wait_for_timeout(600); save("roles-after-reload")
    b.close()
