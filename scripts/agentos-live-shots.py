"""Screenshots of the Agent OS screens running against the real routes (tokener-agentos), not the sample workspace.
Start the development server first (it seeds a small bank), then the console pointed at it:
  java -Ddev.tick=4 -cp ... io.tokener.agentos.devserver.AgentOsDevServer 8092
  TOKENER_API_ORIGIN=http://127.0.0.1:8092 npx next dev -p 3111
Run:  BASE=http://localhost:3111 DST=/tmp/live python3 scripts/agentos-live-shots.py [name ...]
The page signs in through the development server's refresh route, so no demo flag is set. Viewport 1600x1000 at 1.5x, saved as png."""
import os, sys, time
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://localhost:3111")
DST = os.environ.get("DST", "/tmp/live") + "/"
ONLY = set(sys.argv[1:])
def keep(n): return not ONLY or n in ONLY

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 1600, "height": 1000}, device_scale_factor=1.5)
    c.set_default_navigation_timeout(180000); c.set_default_timeout(30000)
    c.add_init_script("try{localStorage.setItem('tok.tour.off','1');localStorage.setItem('tok.stories.off','1')}catch(e){}")
    pg = c.new_page()
    def save(name): pg.screenshot(path=f"{DST}{name}.png"); print("saved", name, flush=True)
    def go(path, wait=1800):
        pg.goto(BASE + path, wait_until="networkidle"); pg.wait_for_timeout(wait)
    def first_agent(title):
        go("/agents/registry"); pg.get_by_role("link", name=title).first.click(); pg.wait_for_url("**/agents/registry/agt-*"); pg.wait_for_timeout(1500)

    if keep("live-overview"): go("/agents"); save("live-overview")
    if keep("live-registry"): go("/agents/registry"); save("live-registry")
    if keep("live-register") or keep("live-registered"):
        go("/agents/registry"); pg.get_by_role("button", name="Register agent").first.click(); pg.wait_for_timeout(600)
        pg.get_by_placeholder("claims-intake").fill("claims-intake"); pg.get_by_placeholder("Claims intake").fill("Claims intake")
        pg.get_by_placeholder("Collects claim details and checks them for completeness.").fill("Collects claim details and checks them for completeness.")
        pg.get_by_placeholder("Lending").fill("Insurance"); pg.get_by_placeholder("claude-sonnet, gpt-4o").fill("claude-sonnet")
        if keep("live-register"): save("live-register")
        pg.get_by_role("button", name="Register agent").last.click(); pg.wait_for_timeout(1500)
        if keep("live-registered"): go("/agents/registry"); pg.get_by_placeholder("Search name, owner, framework").fill("claims"); pg.wait_for_timeout(500); save("live-registered")
    if keep("live-agent"): first_agent("Credit assessor"); save("live-agent")
    if keep("live-runtime"): first_agent("Credit assessor"); pg.get_by_role("tab", name="Runtime").click(); pg.wait_for_timeout(1200); save("live-runtime")
    if keep("live-switch"):
        first_agent("Alert triage"); pg.get_by_role("tab", name="Runtime").click(); pg.wait_for_timeout(1000)
        pg.get_by_role("button", name="Switch runtime").first.click(); pg.wait_for_timeout(1800); save("live-switch")
        pg.get_by_role("button", name="Switch now").click(); pg.wait_for_timeout(1500); save("live-switched")
        pg.get_by_role("button", name="Close", exact=True).last.click(); pg.wait_for_timeout(800)
        pg.get_by_role("tab", name="History").click(); pg.wait_for_timeout(1000); save("live-history")
    if keep("live-rules"):
        first_agent("Application intake"); pg.get_by_role("tab", name="Runtime").click(); pg.wait_for_timeout(1000)
        pg.get_by_text("What it sees now").first.scroll_into_view_if_needed(); pg.wait_for_timeout(800); save("live-rules")
        pg.get_by_role("button", name="Busy", exact=True).click(); pg.wait_for_timeout(2500)
        pg.get_by_text("What it sees now").first.scroll_into_view_if_needed(); save("live-rules-busy")
        pg.wait_for_timeout(int(os.environ.get("WAIT", "70000"))); pg.reload(wait_until="networkidle"); pg.wait_for_timeout(1500)
        pg.get_by_role("tab", name="Runtime").click(); pg.wait_for_timeout(1200); pg.get_by_text("Recent moves").first.scroll_into_view_if_needed(); pg.wait_for_timeout(600); save("live-rules-moved")
    if keep("live-forge"):
        first_agent("Dispute triage"); pg.wait_for_timeout(1000); save("live-forge-agent")
        pg.get_by_role("link", name="Edit in Forge").first.click()
        pg.wait_for_timeout(2500); save("live-forge-edit")
        pg.get_by_label("Version").first.fill("0.3.0"); pg.get_by_role("button", name="Save version").scroll_into_view_if_needed(); pg.wait_for_timeout(500); save("live-forge-edit-save")
        pg.get_by_role("button", name="Save version").click(); pg.wait_for_timeout(2500)
        pg.get_by_role("tab", name="History").click(); pg.wait_for_timeout(1200); save("live-forge-versions")
        go("/agents/forge", 2500); pg.get_by_label("Name").first.fill("claims-intake"); pg.get_by_label("Display name").first.fill("Claims intake")
        pg.wait_for_timeout(600); save("live-forge-new")
        pg.get_by_role("button", name="Create agent").scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.get_by_role("button", name="Create agent").click(); pg.wait_for_timeout(3000); save("live-forge-created")
    if keep("live-activity"): first_agent("Application intake"); pg.get_by_role("tab", name="Activity").click(); pg.wait_for_timeout(1500); save("live-activity")
    if keep("live-audit"): go("/agents/audit"); save("live-audit")
    if keep("live-suspend"):
        first_agent("Liquidity reporter"); pg.get_by_role("button", name="Suspend").first.click(); pg.wait_for_timeout(600)
        pg.get_by_placeholder("Why (goes in the trail)").fill("Reconciling the treasury feed"); save("live-suspend")
        pg.get_by_role("button", name="Suspend").last.click(); pg.wait_for_timeout(1500); save("live-suspended")
    if keep("live-notconnected"): go("/agents/cli"); save("live-notconnected")
    if keep("live-traces"):
        go("/agents/traces", 3000); save("live-traces")
        pg.locator("a[href^='/agents/traces?trace=']").first.click(); pg.wait_for_timeout(3000); save("live-trace-detail")
        go("/agents/traces", 2500); pg.get_by_role("tab", name="Metrics").click(); pg.wait_for_timeout(2000); save("live-traces-metrics")
        go("/agents/traces", 2500); pg.get_by_role("tab", name="Dependencies").click(); pg.wait_for_timeout(2500); save("live-traces-dependencies")
        pg.locator("svg[aria-label^='Dependency map']").scroll_into_view_if_needed(); pg.get_by_role("switch", name="Mesh links").click(); pg.get_by_role("switch", name="Addresses and network settings").click(); pg.wait_for_timeout(800); save("live-traces-dependencies-details")
        pg.get_by_role("button", name="Credit assessor, 35 traces").first.hover(); pg.wait_for_timeout(700); save("live-traces-dependencies-hover")
        pg.locator("svg[aria-label^='Dependency map']").scroll_into_view_if_needed()
        pg.locator("svg[aria-label^='Dependency map'] path[stroke='transparent']").first.dispatch_event("click"); pg.wait_for_timeout(900)
        pg.locator("aside[aria-label='Dependency details']").wait_for(state="visible"); pg.locator("aside[aria-label='Dependency details']").evaluate("e => e.parentElement.scrollIntoView({block: 'center'})"); pg.wait_for_timeout(800); save("live-traces-dependencies-selected")
        pg.get_by_role("button", name="Credit assessor, 35 traces").first.dispatch_event("click"); pg.wait_for_timeout(900); save("live-traces-dependencies-agent-panel")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
        pg.locator("svg[aria-label^='Dependency map'] path[stroke='transparent']").first.dispatch_event("dblclick"); pg.wait_for_url("**/traces/dependency**", timeout=60000); pg.wait_for_timeout(3000); save("live-traces-dependency-page")
    if keep("live-conductor"):
        go("/agents/conductor", 3500); save("live-conductor")
        pg.get_by_text("Customer screening").first.click(); pg.wait_for_timeout(900); save("live-conductor-screening")
        pg.get_by_role("button", name="Edit").first.click(); pg.wait_for_timeout(900); save("live-conductor-edit")
        pg.locator("label:has-text(\"KYC checker\") input").uncheck(); pg.get_by_role("button", name="Save workflow").click(); pg.wait_for_timeout(1500); save("live-conductor-refused")
        pg.locator("label:has-text(\"KYC checker\") input").check(); pg.locator("input").first.fill("Customer screening v2"); pg.get_by_role("button", name="Save workflow").click(); pg.wait_for_timeout(2500); save("live-conductor-saved")
        pg.get_by_text("Loan origination").first.click(); pg.wait_for_timeout(800)
        pg.locator("a[href^='/agents/traces?q=']").first.click(); pg.wait_for_url("**/agents/traces?q=*", timeout=60000); pg.wait_for_timeout(3000); save("live-conductor-run-traces")
    if keep("live-conductor-flow"):
        go("/agents/conductor", 3500); pg.get_by_text("Loan origination").first.click(); pg.wait_for_timeout(900)
        pg.evaluate("window.scrollBy(0, 760)"); pg.wait_for_timeout(500); save("live-conductor-dataflow")
        pg.get_by_role("button", name="Edit").first.click(); pg.wait_for_timeout(900)
        pg.get_by_text("Request fields").scroll_into_view_if_needed(); pg.wait_for_timeout(400); save("live-conductor-flow-editor")
        pg.get_by_role("button", name="Add a request field").click(); pg.get_by_label("Field name").last.fill("bad name"); pg.wait_for_timeout(500)
        pg.get_by_role("button", name="Save workflow").click(); pg.wait_for_timeout(1500)
        pg.locator("[role=dialog]").first.evaluate("e => { const s = e.querySelector('.overflow-auto, .overflow-y-auto'); if (s) s.scrollTop = s.scrollHeight; }")
        pg.wait_for_timeout(500); save("live-conductor-flow-refused")
    if keep("live-evals"):
        go("/agents/evals", 3500); save("live-evals")
        pg.get_by_text("Credit assessment").first.click(); pg.wait_for_timeout(1200); save("live-evals-suite")
        pg.get_by_role("tab", name="Cases").click(); pg.wait_for_timeout(700)
        pg.get_by_placeholder("Where is my order 4411?").fill("Applicant 1049, income 6,100, requests 9,000."); pg.get_by_placeholder("It ships Tuesday").fill("approve")
        pg.get_by_role("button", name="Add case").click(); pg.wait_for_timeout(1500); save("live-evals-case-added")
        pg.get_by_role("tab", name="Scorers").click(); pg.wait_for_timeout(700); save("live-evals-scorers")
        go("/agents/evals", 3000); pg.get_by_text("Application intake").first.click(); pg.wait_for_timeout(1200)
        row = pg.locator("tbody tr:has-text('Fail')").first; row.scroll_into_view_if_needed(); pg.evaluate("window.scrollBy(0, 300)"); pg.wait_for_timeout(500); save("live-evals-failing-case")
        row.get_by_role("link", name="Trace", exact=True).click(); pg.wait_for_timeout(4000); save("live-evals-case-trace")
        go("/agents/evals", 2500); pg.get_by_role("button", name="New suite").click(); pg.wait_for_timeout(600); pg.get_by_label("Name").last.fill("Payment preparation"); save("live-evals-new")
    if keep("live-networks"):
        go("/agents/networks", 2500); save("live-networks")
        pg.get_by_text("Network canvas").first.scroll_into_view_if_needed(); pg.wait_for_timeout(1200); save("live-networks-canvas")
        pg.get_by_text("Every agent").first.scroll_into_view_if_needed(); pg.wait_for_timeout(800); save("live-networks-coverage")
    if keep("live-network-new"):
        go("/agents/networks", 1500); pg.get_by_role("button", name="New network").click(); pg.wait_for_timeout(600)
        pg.get_by_placeholder("Finance core").fill("Digital onboarding"); pg.get_by_placeholder("Agents that decide, match and pay.").fill("Account opening agents. Reached only by the customer edge.")
        save("live-network-new")
        pg.get_by_role("button", name="Create network").click(); pg.wait_for_timeout(1800); save("live-network-created")
    if keep("live-network-peering"):
        go("/agents/networks", 1500); pg.get_by_role("button", name="Change").first.click(); pg.wait_for_timeout(700)
        pg.locator("input[type=checkbox]").nth(2).click(); pg.wait_for_timeout(1500); save("live-network-peering")
    if keep("live-network-members"):
        go("/agents/networks", 1500); pg.get_by_role("button", name="Manage").nth(3).click(); pg.wait_for_timeout(700); save("live-network-members")
    if keep("live-agent-network"):
        first_agent("Payment preparer"); pg.get_by_role("tab", name="Network").click(); pg.wait_for_timeout(1500); save("live-agent-network")
    if keep("live-agent-network-weak") or keep("live-agent-network-saved"):
        first_agent("Web chat agent"); pg.get_by_role("tab", name="Network").click(); pg.wait_for_timeout(1500); save("live-agent-network-weak")
        if keep("live-agent-network-saved"):
            pg.get_by_role("button", name="Public, hardened").first.click(); pg.wait_for_timeout(800)
            pg.get_by_role("button", name="Save network settings").click(); pg.wait_for_timeout(1800); pg.evaluate("window.scrollTo(0,0)"); pg.wait_for_timeout(500); save("live-agent-network-saved")
    if keep("live-audit-networks"):
        go("/agents/audit", 2500); save("live-audit-networks")
    if keep("live-agent-network-none"):
        first_agent("Offer writer"); pg.get_by_role("tab", name="Network").click(); pg.wait_for_timeout(1500); save("live-agent-network-none")
    if keep("live-mesh"):
        go("/agents/mesh", 2500); save("live-mesh")
        pg.locator("a[href^='/agents/mesh/']", has_text="Loan origination").first.click(); pg.wait_for_url("**/agents/mesh/**", timeout=60000); pg.wait_for_timeout(5000); save("live-mesh-loan")
        pg.get_by_role("tab", name="Design").click(); pg.wait_for_timeout(800); save("live-mesh-design")
        pg.get_by_role("tab", name="Limits and context").click(); pg.wait_for_timeout(800); save("live-mesh-limits")
    if keep("live-mesh-offer"):
        go("/agents/mesh", 1500); pg.locator("a[href^='/agents/mesh/']", has_text="Offer desk").first.click(); pg.wait_for_url("**/agents/mesh/**", timeout=60000); pg.wait_for_timeout(4000); save("live-mesh-offer")
        pg.get_by_role("tab", name="Health").click(); pg.wait_for_timeout(1000); save("live-mesh-offer-health")
    if keep("live-mesh-fixed"):
        import json, urllib.request
        api = "http://127.0.0.1:8092/api/v1/orgs/org-demo/agentos"; hdr = {"Authorization": "Bearer dev.admin.ada@acme.test", "Content-Type": "application/json"}
        def call(m, path, body=None):
            r = urllib.request.Request(api + path, method=m, headers=hdr, data=json.dumps(body).encode() if body is not None else None)
            return json.loads(urllib.request.urlopen(r).read() or b"null")
        nets = {n["name"]: n["id"] for n in call("GET", "/networks")}; ags = {a["name"]: a["id"] for a in call("GET", "/agents?size=100")["content"]}
        call("PUT", "/networks/%s/members/%s" % (nets["Lending"], ags["offer-writer"]))
        go("/agents/mesh", 1500); pg.locator("a[href^='/agents/mesh/']", has_text="Offer desk").first.click(); pg.wait_for_url("**/agents/mesh/**", timeout=60000); pg.wait_for_timeout(4000); save("live-mesh-offer-fixed")
        pg.get_by_role("button", name="Go live").click(); pg.wait_for_timeout(1800); save("live-mesh-offer-live")
    if keep("live-mesh-new"):
        go("/agents/mesh", 1500); pg.get_by_role("button", name="New mesh").click(); pg.wait_for_timeout(700)
        pg.get_by_placeholder("Motor claims").fill("Account opening"); pg.get_by_placeholder("Insurance").fill("Retail banking")
        pg.locator("input[placeholder^='Take a claim']").fill("Open a current account for a new customer, screened and ready to use")
        pg.get_by_label("Owner").first.fill("Digital onboarding")
        pg.get_by_label("Application intake", exact=False).first.check(); pg.get_by_label("Alert triage", exact=False).first.check(); pg.get_by_label("Branch copilot", exact=False).first.check()
        save("live-mesh-new")
        pg.get_by_role("button", name="Create mesh").click(); pg.wait_for_url("**/agents/mesh/msh*", timeout=60000); pg.wait_for_timeout(3500); save("live-mesh-created")
        pg.get_by_role("tab", name="Health").click(); pg.wait_for_timeout(900); save("live-mesh-created-health")
    if keep("live-approvals"):
        go("/agents/approvals", 3000); save("live-approvals")
        pg.get_by_role("button", name="Release USD 3,150").click(); pg.wait_for_timeout(900)
        pg.get_by_label("Reason", exact=False).first.fill("Looks fine"); pg.get_by_role("button", name="Approve", exact=True).click(); pg.wait_for_timeout(1200); save("live-approvals-found")
        pg.get_by_label("Reason", exact=False).first.fill("The account number differs from the one on file, so we will confirm by phone first"); pg.get_by_role("button", name="Decline").click(); pg.wait_for_timeout(1800)
        pg.get_by_role("button", name="Release USD 48,200").click(); pg.wait_for_timeout(900)
        pg.get_by_label("Reason", exact=False).first.fill("Invoice and supplier check out against the order"); pg.get_by_role("button", name="Approve", exact=True).click(); pg.wait_for_timeout(1800); save("live-approvals-second")
        pg.get_by_role("tab", name="Activity").click(); pg.wait_for_timeout(500)
        pg.get_by_role("tab", name="Decided").click(); pg.wait_for_timeout(900); save("live-approvals-decided")
    if keep("live-context"):
        go("/agents/context", 3000); save("live-context")
        pg.get_by_role("tab", name="Members").click(); pg.wait_for_timeout(700); save("live-context-members")
        pg.get_by_role("tab", name="Tiers and rules").click(); pg.wait_for_timeout(700)
        pg.get_by_label("Expires after, seconds").fill("3"); pg.wait_for_timeout(500); pg.evaluate("window.scrollTo(0, document.body.scrollHeight)"); pg.wait_for_timeout(500); save("live-context-error")
        pg.get_by_label("Expires after, seconds").fill("14400"); pg.get_by_label("Size limit, MB").fill("256"); pg.wait_for_timeout(300)
        pg.get_by_role("button", name="Save space").click(); pg.wait_for_timeout(1800); save("live-context-saved")
        pg.get_by_role("button", name="New space").click(); pg.wait_for_timeout(600); pg.get_by_placeholder("Claims case file").fill("Onboarding handoff"); save("live-context-new")
        pg.get_by_role("button", name="Create space").click(); pg.wait_for_timeout(2500); save("live-context-created")
        pg.get_by_role("tab", name="Plan a write").click(); pg.wait_for_timeout(600); save("live-context-plan")
    if keep("live-constellation"):
        import json, urllib.request
        r = urllib.request.Request("http://127.0.0.1:8092/api/v1/orgs/org-demo/agentos/agents?size=100", headers={"Authorization": "Bearer dev.admin.ada@acme.test"})
        ids = {a["name"]: a["id"] for a in json.loads(urllib.request.urlopen(r).read())["content"]}
        go("/agents/constellation", 4000); save("live-constellation")
        go("/agents/constellation?agent=" + ids["credit-assessor"], 4000); save("live-constellation-agent")
        go("/agents/constellation?view=graph", 4000); save("live-constellation-graph")
    b.close()
