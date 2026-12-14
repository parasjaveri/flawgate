"""Exercise the Pages editor handoff offline with Python Playwright and Chrome."""
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1] / "docs"
SITE = "https://preview.test/"
TOOLS = ("codex", "codex", "claude", "cursor", "windsurf", "antigravity")


def frame(page):
    return page.evaluate("""() => {
        const source = document.querySelector('#silk-waves');
        const copy = document.createElement('canvas');
        copy.width = 180;
        copy.height = 120;
        copy.getContext('2d').drawImage(source, 0, 0, 180, 120);
        return copy.toDataURL();
    }""")


COMMAND = "npx -y flawgate@latest init"


def check_installer(page):
    page.goto(SITE + "install.html")
    assert page.locator("main code").first.inner_text() == COMMAND
    assert page.locator("#hero-cli-cmd").evaluate(
        "el => el.getBoundingClientRect().bottom <= innerHeight && el.getBoundingClientRect().top < document.querySelector('#tab-codex').getBoundingClientRect().top")
    page.click("#install-all .clip")
    page.wait_for_selector('#install-all [data-state=ok]')
    assert page.evaluate("navigator.clipboard.readText()") == COMMAND
    for tool in dict.fromkeys(TOOLS):
        page.goto(SITE + "install.html#use-" + tool)
        assert page.locator("#setup-" + tool).is_visible()
        assert page.locator("#setup-" + tool).inner_text() == COMMAND + " --target " + tool
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def check_home(page):
    page.goto(SITE)
    page.evaluate("document.fonts.ready")
    assert page.locator("#motion").is_hidden()
    assert page.locator("#silk-waves").is_visible()
    assert "seats" not in page.locator("main").inner_text()
    assert "FlawGate Finance" in page.locator(".soon").inner_text()
    assert page.locator("#buyer-case").is_visible()
    field = page.locator("#brief-text")
    assert field.input_value() == page.locator("#sample-foresight p span").inner_text()
    field.fill("Check a launch")
    page.click('[data-pick="marketing"]')
    field.fill("Position a demo")
    page.click('#copy-brief')
    assert page.evaluate("navigator.clipboard.readText()") == "Position a demo"
    page.click('[data-pick="flawgate"]')
    assert field.input_value() == page.locator("#sample-flawgate p span").inner_text()
    page.click('[data-pick="foresight"]')
    assert field.input_value() == "Check a launch"
    field.fill("  ")
    assert page.locator("#copy-brief").is_disabled()
    field.fill("Check a launch")
    assert page.locator("#foresight").get_attribute("aria-selected") == "true"
    assert page.locator("#setup-action").evaluate("a=>a.getBoundingClientRect().bottom <= innerHeight")
    page.click("#copy-buyer")
    page.wait_for_function("() => document.querySelector('#copy-buyer').textContent.includes('Copied')")
    assert page.evaluate("navigator.clipboard.readText()") == page.locator("#sample-foresight p span").inner_text()
    assert "24 working product links" in page.evaluate("navigator.clipboard.readText()")
    assert page.locator("#compare-steps").is_visible()
    assert "select FlawGate Foresight" in page.locator("#compare-steps").inner_text()
    page.click("#answers summary")
    assert "first-time buyer" in page.locator("#answers").inner_text()
    page.click("#answers summary")
    page.evaluate("scrollTo(0,0)")
    still = frame(page)
    page.wait_for_timeout(250)
    assert frame(page) == still
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_selector("#motion")
    page.wait_for_timeout(500)
    assert frame(page) != still
    page.click("#motion")
    assert page.locator("#motion").get_attribute("aria-pressed") == "true"
    paused = frame(page)
    page.wait_for_timeout(250)
    assert frame(page) == paused
    page.click("#motion")
    page.wait_for_timeout(500)
    assert frame(page) != paused
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("#motion", state="hidden")
    for tab, cmd in (("flawgate", "flawgate"), ("foresight", "flawgate-foresight"),
                     ("marketing", "flawgate-marketing")):
        page.click("#" + tab)
        assert page.locator('[role="tab"][aria-selected=true]').get_attribute("id") == tab
        assert page.locator("[role=tabpanel]:visible").count() == 1
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        sample = page.locator("#sample-" + tab + " p span").inner_text()
        page.click('[data-copy="sample"]')
        page.wait_for_function("() => document.querySelector('[data-copy=sample]').textContent.includes('Copied')")
        assert page.evaluate("navigator.clipboard.readText()") == sample
        assert page.locator(".actions .primary").get_attribute("id") == "setup-action"
        assert page.locator("#setup-action").get_attribute("href") == "./install.html"
        page.click("#setup-action")
        assert page.locator("#setup code").first.inner_text() == COMMAND
        assert set(page.locator("#setup .editor-links a").evaluate_all(
            "links => links.map(a=>a.hash.slice(5))")) == set(TOOLS)
        if page.locator("#send-setup").is_visible():
            page.click("#send-setup")
            page.wait_for_function("() => document.querySelector('#send-setup').textContent.includes('copied')")
            assert page.evaluate("navigator.clipboard.readText()") == SITE + "install.html"
        assert page.locator(".practice p").inner_text() == sample
        assert "$" + cmd + "." in page.locator("#cli").inner_text()
        assert page.locator("#desk").inner_text() == page.locator("#hint").inner_text()
        page.click('[data-copy="code"]')
        page.wait_for_function("() => document.querySelector('[data-copy=code]').textContent.includes('Copied')")
        assert page.evaluate("navigator.clipboard.readText()") == COMMAND
        page.keyboard.press("Escape")
    page.locator("#marketing").press("Home")
    page.click("#launch")
    page.locator("button.lab-row").nth(1).click()
    page.click("#lab-primary")
    assert "1 of 3" in page.locator("#lab-status").inner_text()
    assert "$24,000 more upfront" in page.locator("#lab-grid").inner_text()
    page.keyboard.press("Escape")
    page.goto(SITE + "#reply")
    page.click("#try-fix")
    assert page.locator("#review").get_attribute("data-state") == "fixed"
    page.click("#reset-comparison")
    assert page.locator("#try-fix").is_visible()
    page.fill("#draft", "I can call after 6 pm.")
    assert page.locator("#try-fix").is_hidden()
    assert "No mismatch detected" in page.locator("#review").inner_text()
    page.keyboard.press("Escape")
    page.goto(SITE + "#reply")
    assert page.input_value("#draft") == "I can call after 6 pm."
    page.keyboard.press("Escape")
    page.goto(SITE + "examples.html")
    assert page.locator(".gallery-test").is_visible()
    assert page.locator("#setup-action").get_attribute("href").endswith("install.html")
    page.click("#setup-action")
    assert page.input_value("#install-editor") == "all"
    page.click("#pick-all button")
    page.wait_for_function("() => document.querySelector('#pick-all button').textContent.includes('Copied')")
    assert page.evaluate("navigator.clipboard.readText()") == COMMAND
    page.keyboard.press("Escape")
    assert page.locator("#people").count() == 0


def check(browser, width, height):
    context = browser.new_context(viewport={"width": width, "height": height},
                                  reduced_motion="reduce", color_scheme="light",
                                  permissions=["clipboard-read", "clipboard-write"])
    errors = []

    def local(route):
        url = urlsplit(route.request.url)
        path = (ROOT / (url.path.strip("/") or "editor.html")).resolve()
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
    check_home(page)
    check_installer(page)
    page.goto(SITE + "examples.html?example=renewal")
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
