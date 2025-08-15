# Sample browser-use test for www.bestbuy.com
from browser_use import step, test

@test("Visit BestBuy homepage and check title")
def test_bestbuy_homepage(page):
    page.goto("https://www.bestbuy.com/")
    page.wait_for_selector("body")
    assert "Best Buy" in page.title()

@test("Search for 'laptop' and check results")
def test_bestbuy_search(page):
    page.goto("https://www.bestbuy.com/")
    page.wait_for_selector("input[name='st']")
    page.fill("input[name='st']", "laptop")
    page.keyboard.press("Enter")
    page.wait_for_selector(".sku-item")
    assert "laptop".lower() in page.content().lower()
