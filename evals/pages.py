"""Exercise the Pages editor handoff offline with Python Playwright and Chrome."""
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1] / "docs"
SITE = "https://preview.test/"
TOOLS = ("codex", "codex", "claude", "cursor", "windsurf", "antigravity")


def check(browser, width, height):
    context = browser.new_context(viewport={"width": width, "height": height},
                                  reduced_motion="reduce", color_scheme="light",
                                  permissions=["clipboard-read", "clipboard-write"])
    errors = []

    def local(route):
        url = urlsplit(route.request.url)
        path = (ROOT / (url.path.strip("/") or "index.html")).resolve()
        if (url.netloc != "preview.test" or route.request.method != "GET"
                or not path.is_relative_to(ROOT) or not path.is_file()):
            errors.append(url.path)
            route.abort()
        else:
            route.fulfill(path=path)

    context.route("**/*", local)
    page = context.new_page()
    page.set_default_timeout(8000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(SITE)
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("#cost").evaluate("el => el.getBoundingClientRect().bottom <= innerHeight")
    for i, tool in enumerate(TOOLS):
        page.select_option("#example-editor", str(i))
        assert page.locator("#mention").inner_text() == (
            "@FlawGate" if i == 0 else "$flawgate" if i == 1 else "/flawgate")
        assert page.locator("#setup-action").get_attribute("href").endswith("#use-" + tool)
        page.click("#setup-action")
        assert page.input_value("#install-editor") == str(i)
        panel = page.locator(f"#pick-{i}")
        assert panel.is_visible()
        panel.locator("button").click()
        page.wait_for_function("() => document.querySelector('dialog section:not([hidden]) button').textContent.includes('Copied')")
        assert page.evaluate("navigator.clipboard.readText()") == "npx -y flawgate@latest init --target " + tool
        page.keyboard.press("Escape")
        assert page.evaluate("document.activeElement.id") == "setup-action"

    for count, amount in ((0, "29,400"), (1, "28,665"), (36, "2,940"), (39, "735"), (40, "0")):
        page.locator("#people").fill(str(count))
        page.click(".try-link")
        assert page.input_value("#preflight textarea") == page.locator("#sample-text").text_content()
        assert "$" + amount + " " in page.locator("#preflight output").inner_text(), count
    page.locator("#preflight textarea").fill("Keep this draft")
    page.locator("#people").fill("24")
    page.click(".try-link")
    assert page.input_value("#preflight textarea") == "Keep this draft"
    page.wait_for_function("() => document.activeElement === document.querySelector('#preflight textarea')")
    page.locator("#scheme").press("Space")
    page.wait_for_selector('html[data-scheme="dark"]')
    page.reload()
    assert page.locator("html").get_attribute("data-scheme") == "dark"
    page.goto(SITE + "install.html#use-windsurf")
    assert page.locator("#setup-windsurf").is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    context.close()
    print(f"Passed at {width}x{height}")


if __name__ == "__main__":
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel="chrome")
        try:
            for size in ((320, 690), (390, 844), (1366, 768)):
                check(chrome, *size)
        finally:
            chrome.close()
