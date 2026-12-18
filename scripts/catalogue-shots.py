"""Screenshots of the Model Catalogue (customer), the Amazon Ergo page, the Bedrock API-key provider step, and the operator's catalogue page, against the real routes.
Start the dev server and the console as in scripts/agentos-live-shots.py. Run:  BASE=http://localhost:3111 DST=/tmp/live python3 scripts/catalogue-shots.py"""
import os
from playwright.sync_api import sync_playwright
BASE = os.environ.get("BASE", "http://localhost:3111"); DST = os.environ.get("DST", "/tmp/live") + "/"
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 1600, "height": 1000}, device_scale_factor=1.5)
    c.set_default_navigation_timeout(180000); c.set_default_timeout(30000)
    c.add_init_script("try{localStorage.setItem('tok.tour.off','1');localStorage.setItem('tok.stories.off','1')}catch(e){}")
    pg = c.new_page()
    def save(n, full=False): pg.screenshot(path=f"{DST}{n}.png", full_page=full); print("saved", n, flush=True)
    def go(path, wait=1800): pg.goto(BASE + path, wait_until="networkidle"); pg.wait_for_timeout(wait)
    def role(r): pg.evaluate(f"localStorage.setItem('tokener.role','{r}')")
    go("/dashboard"); role("org_admin")
    go("/models/catalogue"); save("cat-list")
    go("/models/catalogue/amazon-ergo-1-0"); save("cat-ergo", True)
    go("/models/catalogue/amazon-nova-2-lite"); save("cat-nova-lite", True)
    go("/providers/new?kind=bedrock-key&model=global.amazon.ergo-1.0"); save("cat-wizard-bedrock")
    role("operator")
    go("/platform/model-catalogue"); save("cat-operator")
    pg.get_by_role("button", name="Add a model").click(); pg.wait_for_timeout(600)
    pg.get_by_role("button", name="Check").click(); pg.wait_for_timeout(1200); save("cat-operator-editor")
    b.close()
