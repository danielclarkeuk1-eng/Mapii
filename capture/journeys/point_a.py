"""Point A Hotels: book one night at Kings Cross, London, stopping before payment.

A live public site (https://www.pointahotels.com). robots.txt allows the
booking pages; the walk never enters card details or presses
"Finalise payment". Visit lightly: one walk at a time.

Triptease's marketing pop-up is removed before each capture because it covers
the booking bar. Its price-check widget is part of the experience, so it stays
in the screenshots and is only removed just before a click it would block.
The chat bubble is left in place.
"""
import datetime as dt

PRODUCT = {
    "name": "Point A Hotels",
    "url": "https://www.pointahotels.com",
    "sector": "Travel: hotel booking",
    "note": "Live public website. Captured read-only; no booking made, no payment details entered.",
}
JOURNEY = {
    "name": "Book a room",
    "goal": "Book one night at Point A Kings Cross for two guests, stopping before payment.",
    "flow": "standard",
}
STAGES = ["Search", "Room", "Rate", "Details"]

HOTEL = "POALKING"  # Kings Cross


def _ms(d: dt.date) -> str:
    # The calendar marks each day with its UTC midnight in milliseconds.
    return str(int(dt.datetime(d.year, d.month, d.day, tzinfo=dt.timezone.utc).timestamp() * 1000))


def _clear_overlays(page):
    page.evaluate("() => document.querySelectorAll('iframe[name^=triptease]').forEach(f => f.remove())")


def _clear_widgets(page):
    page.evaluate("() => document.querySelectorAll('iframe.tt_widget').forEach(f => f.remove())")


def walk(rec):
    page = rec.page
    vis = lambda css: page.locator(f"{css}:visible").first
    check_in = dt.date.today() + dt.timedelta(days=14)
    check_out = check_in + dt.timedelta(days=1)

    def cap(*a, **k):
        _clear_overlays(page)
        return rec.capture(*a, **k)

    # 1. Search
    rec.goto("/")
    page.wait_for_timeout(2500)
    allow = page.get_by_role("button", name="Allow all")
    if allow.count():
        cap("Search", "Homepage", kind="page", description="First visit: the cookie banner covers the homepage until a choice is made.", top_only=True)
        rec.click(allow, "Allow all cookies")
        page.wait_for_timeout(2500)
    cap("Search", "Cookies accepted", kind="state" if rec.current else "page",
        description="The booking bar: location, dates, guests and promo code. A chat bubble sits bottom left.")

    mobile = rec.viewport == "mobile"
    if mobile:
        rec.click(page.locator("p.book-now"), "Book now")
        cap("Search", "Booking panel open", kind="state", top_only=True,
            description="On mobile the booking bar is folded into a Book now strip at the bottom of the screen.")
    m = "-m" if mobile else ""
    rec.click(vis("#location-label" + m) if mobile else page.get_by_text("Location", exact=True).filter(visible=True).first, "Location")
    cap("Search", "Location list open", kind="state", description="Hotels grouped by city; London has several sites.", top_only=True)
    rec.click(vis(f"a[data-value={HOTEL}]"), "Hotel: Kings Cross")
    _clear_overlays(page)
    rec.click(vis("#stay-dates-picker" + m), "Dates")
    cap("Search", "Calendar open", kind="state", description="Two-month calendar; past dates are greyed out.", top_only=True)
    rec.click(vis(f'div.day[time="{_ms(check_in)}"]'), f"Check-in {check_in:%d %b}")
    rec.click(vis(f'div.day[time="{_ms(check_out)}"]'), f"Check-out {check_out:%d %b}")
    cap("Search", "Hotel and dates chosen", kind="state",
        description=f"Kings Cross, one night, {check_in:%d %b} to {check_out:%d %b}, 1 room, 2 guests.", top_only=True)
    _clear_overlays(page)
    rec.click(vis("button.btn-search") if mobile else vis("button[type=submit]"), "Search", navigates=True)
    page.wait_for_timeout(2000)

    # 2. Room
    cap("Room", "Select a room", description="Room types with window options and member pricing. A running booking summary sits alongside.")
    _clear_widgets(page)
    rec.click(page.get_by_role("button", name="Select rate").filter(visible=True).first, "Select rate: Cosy Double", navigates=True)
    page.wait_for_timeout(2000)

    # 3. Rate
    cap("Rate", "Choose your rate", description="Non-refundable Saver against Flex. Membership sign-up appears above the rates.")
    _clear_widgets(page)
    rec.click(page.get_by_role("heading", name="A List Flex").first, "Rate: A List Flex")
    cap("Rate", "Flex rate chosen", kind="state", description="Flex rate: pay on arrival, cancel until 2pm on the day.")
    _clear_widgets(page)
    rec.click(page.get_by_role("button", name="Continue").filter(visible=True).first, "Continue", navigates=True)
    page.wait_for_timeout(2000)

    # 4. Details (stop here; never press Finalise payment)
    cap("Details", "Lead guest details", description="Guest details, address and an account password, then Finalise payment. Mapii stops here.")
    _clear_widgets(page)
    first = page.locator("input.form-control:visible").first
    rec.click(first, "First name")
    rec.click(page.locator("input.form-control:visible").nth(1), "Last name")
    rec.click(page.locator("input.form-control:visible").nth(2), "Email")
    rec.test("Leave first and last name empty and move on", expected="An inline message on each required field")
    rec.fill(page.locator("input.form-control:visible").nth(2), "Email", "not-an-email")
    rec.click(page.locator("input.form-control:visible").first, "First name")
    rec.test("Type an invalid email and move on", expected="A message explaining the email format")
    cap("Details", "Validation on empty and invalid fields", kind="state",
        description="Fields left empty and an invalid email. Nothing is submitted.")
