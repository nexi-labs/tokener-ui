"""Screenshots of the Notification Center with channel credentials, against the real notification routes of the dev server.
Start the dev server and the console as in scripts/agentos-live-shots.py. Run:  BASE=http://localhost:3111 DST=/tmp/live python3 scripts/notifications-shots.py"""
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
    def go(path, wait=1800): pg.goto(BASE + path, wait_until="networkidle"); pg.wait_for_timeout(wait)
    def role(r): pg.evaluate(f"localStorage.setItem('tokener.role','{r}')")
    def btn(n): pg.get_by_role("button", name=n, exact=True).first.click(); pg.wait_for_timeout(700)
    go("/dashboard"); role("org_admin")
    go("/notifications"); save("notif-list", True)
    btn("Add channel"); save("notif-pick-kind")
    pg.get_by_role("button", name="Telegram").first.click(); pg.wait_for_timeout(700)
    pg.get_by_label("Name").fill("Ops bot") if pg.get_by_label("Name").count() else pg.get_by_placeholder("On-call group").fill("Ops bot")
    pg.get_by_placeholder("123456:ABC-DEF...").fill("not-a-token"); pg.get_by_placeholder("-1001234567890 or @mychannel").fill("-100987654321")
    pg.wait_for_timeout(400); save("notif-telegram-invalid")
    pg.get_by_placeholder("123456:ABC-DEF...").fill("123456:ABCDEFGHIJKLMNOPQRSTUVWXYZ0123"); pg.wait_for_timeout(300); save("notif-telegram-paste")
    pg.get_by_role("button", name="From my Vault").click(); pg.wait_for_timeout(500)
    pg.get_by_placeholder("vault:secret/notify/telegram#botToken").fill("vault:secret/notify/ops#botToken")
    pg.get_by_placeholder("https://vault.example.com:8200").fill("https://vault.acme.test:8200"); pg.get_by_placeholder("hvs....").fill("hvs.readonly-token-for-one-path")
    pg.wait_for_timeout(400); save("notif-telegram-vault", True)
    pg.get_by_role("button", name="Add channel", exact=True).last.click(); pg.wait_for_timeout(1500)
    go("/notifications"); save("notif-list-after", True)
    # a test send reaches the network for real; outbound traffic is blocked here, so the honest result is a failure with no credential in it
    pg.get_by_role("button", name="Send test").last.click(); pg.wait_for_timeout(500); save("notif-test-form")
    pg.get_by_role("button", name="Send test", exact=True).last.click(); pg.wait_for_timeout(9000); save("notif-test-result")
    pg.get_by_role("button", name="Done").click(); pg.wait_for_timeout(1200)
    pg.get_by_role("button", name="Edit").nth(2).click(); pg.wait_for_timeout(900); save("notif-edit-vault", True)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    btn("Add channel"); pg.get_by_role("button", name="WhatsApp").first.click(); pg.wait_for_timeout(900); save("notif-whatsapp", True)
    b.close()
