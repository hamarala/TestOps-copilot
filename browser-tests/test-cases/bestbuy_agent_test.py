# Sample browser-use agent test for www.bestbuy.com
from browser_use import Agent, step

class BestBuyAgent(Agent):
    @step("Visit BestBuy homepage and check title")
    def visit_homepage(self):
        self.page.goto("https://www.bestbuy.com/")
        self.page.wait_for_selector("body")
        assert "Best Buy" in self.page.title()

    @step("Search for 'laptop' and check results")
    def search_laptop(self):
        self.page.goto("https://www.bestbuy.com/")
        self.page.wait_for_selector("input[name='st']")
        self.page.fill("input[name='st']", "laptop")
        self.page.keyboard.press("Enter")
        self.page.wait_for_selector(".sku-item")
        assert "laptop".lower() in self.page.content().lower()

if __name__ == "__main__":
    BestBuyAgent().run()
