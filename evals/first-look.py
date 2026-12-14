"""Optional Chrome test for the private, five-second activity. All requests stay local."""
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

DOCS = Path(__file__).resolve().parents[1] / "docs"
ORIGIN = "https://preview.test"


def exercise(browser, width, *, proof=False, rotate_during=False, manual=False):
    size = {"width": width, "height": 844}
    context = browser.new_context(viewport=size, reduced_motion="reduce",
                                  permissions=["clipboard-read", "clipboard-write"])
    requests = []

    def local(route):
        req = route.request
        url = urlsplit(req.url)
        requests.append((req.method, req.url))
        path = (DOCS / (url.path.lstrip("/") or "index.html")).resolve()
        if (url.netloc != "preview.test" or not path.is_relative_to(DOCS)
                or not path.is_file() or req.method != "GET"):
            route.abort()
        else:
            route.fulfill(path=path)

    context.route("**/*", local)
    # Exercise both random outcomes deterministically without test routes in production.
    context.add_init_script("crypto.getRandomValues = bytes => bytes.fill(" + str(int(proof)) + ")")
    if manual:
        context.add_init_script("Object.defineProperty(navigator, 'clipboard', {value:undefined})")
    page = context.new_page()
    page.set_default_timeout(9000)
    page.goto(ORIGIN + "/first-look.html")
    expected = "phone" if width <= 700 else "wide"
    code = "M7" if proof else "K4"
    story = "foresight" if proof else "flawgate"
    preview = "test-" + ("gallery-" if proof else "") + expected + ".png?v=install1"
    page.locator("#begin").click()
    assert page.locator("#screen").get_attribute("src").endswith("/" + preview)
    page.locator("#view").wait_for(state="visible")
    start = page.evaluate("performance.now()")
    assert not page.locator("#recall").is_visible()
    other = {"width": 1024 if width < 700 else 390, "height": 844}
    if rotate_during:
        page.set_viewport_size(other)
    page.locator("#recall").wait_for(state="visible")
    assert 4800 <= page.evaluate("performance.now()") - start < 7000
    assert not page.locator("#view").is_visible()
    page.locator("#what").fill("private-recall-answer")
    if not rotate_during:
        page.set_viewport_size(other)
    page.locator("#prior").select_option("No")
    page.locator("#next").click()
    with context.expect_page() as opened:
        page.locator("#visit").click()
    example = opened.value
    example.wait_for_load_state("load")
    assert urlsplit(example.url).path == "/"
    assert urlsplit(example.url).query == "skill=" + story
    assert example.locator("#editor").get_attribute("data-skill") == story
    assert not example.locator("#people").count()
    if proof:
        example.locator("#copy-buyer").click()
        if not manual:
            example.wait_for_function("() => document.querySelector('#copy-buyer').textContent.includes('Copied')")
            assert "24 working product links" in example.evaluate("navigator.clipboard.readText()")
        example.click("#answers summary")
        assert "first-time buyer" in example.locator("#answers").inner_text()
        example.click("#setup-action")
        assert "FlawGate Foresight" in example.locator("#desk").inner_text()
        assert "24 working product links" in example.locator(".practice p").inner_text()
    else:
        example.locator("#launch").click()
        example.locator("button.lab-row").nth(1).click()
        example.click("#lab-primary")
        assert "1 of 3" in example.locator("#lab-status").inner_text()
        example.locator("div.lab-row").nth(1).locator(".restore").click()
        example.click("#lab-primary")
        assert "2 lines" in example.locator("#lab-status").inner_text()
    example.close()
    page.bring_to_front()
    page.locator("#did").fill("private-task-answer")
    page.locator("#copy").click()
    result = page.locator("#share").input_value()
    assert "Had you seen this product before today? No" in result
    assert result.endswith("Test v5 • " + code)
    assert result.splitlines()[0] == "First impression • " + expected + (" • interrupted" if rotate_during else "")
    assert "private-recall-answer" in result and "private-task-answer" in result
    assert "(skipped)" in result
    page.locator("#help").fill("private-edit")
    assert not page.locator("#share").is_visible()
    assert "again" in page.locator("#message").inner_text()
    page.locator("#copy").click()
    updated = page.locator("#share").input_value()
    assert "private-edit" in updated
    if manual:
        assert "selected answers" in page.locator("#message").inner_text()
        assert page.locator("#share").evaluate("e => e.selectionEnd-e.selectionStart === e.value.length")
    else:
        page.get_by_text("Copied. Paste", exact=False).wait_for()
        assert updated == page.evaluate("navigator.clipboard.readText()").replace("\r\n", "\n")
    assert "private-" not in page.evaluate("JSON.stringify([localStorage, sessionStorage])")
    page.reload()
    resized = "phone" if other["width"] <= 700 else "wide"
    assert page.locator("#screen").get_attribute("src") == (
        "./assets/test-" + ("gallery-" if proof else "") + resized + ".png?v=install1")
    assert not page.locator("#what").input_value()
    assert all(method == "GET" and url.startswith(ORIGIN + "/") and "private-" not in url
               for method, url in requests)
    context.close()
    print("Passed", story, expected, "interrupted" if rotate_during else "resized after preview",
          "manual copy" if manual else "clipboard")


if __name__ == "__main__":
    with sync_playwright() as runner:
        chrome = runner.chromium.launch(channel="chrome")
        try:
            exercise(chrome, 390)
            exercise(chrome, 1440, manual=True)
            exercise(chrome, 390, proof=True, rotate_during=True)
            exercise(chrome, 1440, proof=True, manual=True)
        finally:
            chrome.close()
