"""Haven & Pine: book a double room for two nights, stopping at payment.

Haven & Pine is a hotel booking demo built for test-automation practice
(https://github.com/s-chathuranga-j/booking-demo). Run it locally first.
The walk never submits payment.
"""
import datetime as dt

PRODUCT = {
    "name": "Haven & Pine",
    "url": "https://github.com/s-chathuranga-j/booking-demo",
    "sector": "Travel: hotel booking",
    "note": "Demo hotel site built for test-automation practice. Test data only.",
}
JOURNEY = {
    "name": "Book a room",
    "goal": "Book a double room for two nights, stopping at payment without paying.",
    "flow": "standard",
}
TEST_ID_ATTRIBUTE = "data-test-id"
STAGES = ["Search", "Room", "Package", "Guest", "Payment"]


def walk(rec):
    page = rec.page
    tid = page.get_by_test_id
    check_in = dt.date.today() + dt.timedelta(days=14)
    check_out = check_in + dt.timedelta(days=2)

    # 1. Search
    rec.goto("/?flow=standard&ui=v1&bug=none")
    rec.capture("Search", "Search for a stay", description="Landing page with the search card: destination, dates, rooms and guests.")

    rec.click(tid("search-submit-button"), "Search available rooms")
    rec.test("Search with no dates chosen", expected="A clear message asking for dates")
    rec.capture("Search", "Error: no dates", kind="state", description="Searching before choosing dates.")

    rec.click(tid("search-checkin-button"), "Check-in date")
    rec.capture("Search", "Date picker open", kind="state", description="The check-in calendar shows two months; past dates are unavailable.")

    rec.click(tid(f"search-checkin-day-{check_in.isoformat()}"), f"Check-in {check_in:%d %b}")
    rec.click(tid(f"search-checkout-day-{check_out.isoformat()}"), f"Check-out {check_out:%d %b}")
    rec.capture("Search", "Dates chosen", kind="state", description=f"Two nights, {check_in:%d %b} to {check_out:%d %b}, two adults.")
    rec.click(tid("search-submit-button"), "Search available rooms", navigates=True)

    # 2. Room
    rec.capture("Room", "Choose a room", description="Room list with price filter, breakfast filter and sort. One room is sold out.")
    rec.set_range(tid("rooms-price-slider"), "Maximum price", "200")
    rec.test("Lower the maximum price to €200", expected="Rooms above €200 are hidden and the count updates")
    rec.capture("Room", "Price filter applied", kind="state", description="Maximum price set to €200.")
    rec.set_range(tid("rooms-price-slider"), "Maximum price", "420")
    rec.click(tid("rooms-garden-queen-select-button"), "Select room: Garden Queen", navigates=True)

    # 3. Package
    rec.capture("Package", "Choose your experience", description="Pick one package and optional extras. Continue is disabled until a package is picked.")
    rec.test("Continue without a package", expected="Continue stays disabled")
    rec.click(tid("packages-breakfast-radio"), "Package: Morning Ritual")
    rec.check(tid("packages-extra-parking-checkbox"), "Extra: Secure parking")
    rec.capture("Package", "Package and extra chosen", kind="state", description="Morning Ritual with secure parking; the summary updates.")
    rec.click(tid("packages-continue-button"), "Continue to guest information", navigates=True)

    # 4. Guest
    rec.capture("Guest", "Guest information", description="Lead guest details with a running booking summary.")
    rec.click(tid("guest-information-continue-button"), "Continue to payment")
    rec.test("Continue with required details missing", expected="A message naming what is missing")
    rec.capture("Guest", "Error: missing details", kind="state", description="Continuing with an empty form.")
    rec.select(tid("guest-information-title-select"), "Title", "Ms")
    rec.fill(tid("guest-information-first-name-input"), "First name", "Alex")
    rec.fill(tid("guest-information-last-name-input"), "Last name", "Morgan")
    rec.fill(tid("guest-information-email-input"), "Email", "alex.morgan@example.test")
    rec.fill(tid("guest-information-phone-input"), "Phone", "+44 7700 900123")
    rec.select(tid("guest-information-country-select"), "Country", "United Kingdom")
    rec.select(tid("guest-information-arrival-select"), "Arrival time", "15:00 – 18:00")
    rec.click(tid("guest-information-continue-button"), "Continue to payment", navigates=True)

    # 5. Payment (stop here; never submit)
    rec.capture("Payment", "Review and pay", description="Card details in a secure frame, optional notes file, terms and confirm. Mapii stops here.")
    rec.click(tid("checkout-confirm-button"), "Confirm and pay")
    rec.test("Confirm with card and terms not yet completed", expected="A message saying what to complete")
    rec.capture("Payment", "Error: confirm too early", kind="state", description="Confirming before the card and terms are done. No payment is made.")
