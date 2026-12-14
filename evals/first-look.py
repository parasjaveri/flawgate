"""Optional Chrome test for the private, five-second activity. All requests stay local."""
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

DOCS = Path(__file__).resolve().parents[1] / "docs"
ORIGIN = "https://preview.test"


def exercise(browser, width, *, gallery=False, rotate_during=False, manual=False):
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
    context.add_init_script("crypto.getRandomValues = bytes => bytes.fill(" + str(int(gallery)) + ")")
    if manual:
        context.add_init_script("Object.defineProperty(navigator, 'clipboard', {value:undefined})")
    page = context.new_page()
    page.set_default_timeout(9000)
    page.goto(ORIGIN + "/first-look.html")
    expected = "phone" if width <= 700 else "wide"
    code = "M7" if gallery else "K4"
    story = "foresight" if gallery else "flawgate"
    preview = "test-" + ("gallery-" if gallery else "") + expected + ".png?v=white"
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
    example.locator("#launch").click()
    if gallery:
        example.locator("#swipe.broken").wait_for()
        example.wait_for_function("document.activeElement === document.querySelector('.fg-track')")
        for _ in range(2):
            example.locator("#swipe [data-next]").click()
        example.get_by_text("Stuck at 3.", exact=False).wait_for()
        example.locator("[data-fault]").click()
        example.locator("#swipe [data-next]").click()
        example.get_by_text("Photo 4 of 4", exact=True).wait_for()
        example.reload()
        example.locator("#swipe.broken").wait_for()
        assert example.locator("#swipe .fg-state").inner_text() == "Photo 1 of 4"
    else:
        example.get_by_text("They’ll expect you", exact=False).wait_for()
        example.click("#try-fix")
        assert example.input_value("#draft") == "What time after 6 pm works for you?"
        assert example.locator("#review").get_attribute("data-state") == "fixed"
        example.fill("#draft", "I can talk after 6 pm.")
        example.get_by_text("No mismatch detected", exact=False).wait_for()
    example.close()
    page.bring_to_front()
    page.locator("#did").fill("private-task-answer")
    page.locator("#copy").click()
    result = page.locator("#share").input_value()
    assert "Had you seen this product before today? No" in result
    assert result.endswith("Test v3 • " + code)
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
        "./assets/test-" + ("gallery-" if gallery else "") + resized + ".png?v=white")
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
            exercise(chrome, 390, gallery=True, rotate_during=True)
            exercise(chrome, 1440, gallery=True, manual=True)
        finally:
            chrome.close()
