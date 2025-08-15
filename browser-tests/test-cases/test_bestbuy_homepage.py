import asyncio
from browser_use import Agent


async def main():

    agent = Agent(
        task=(
            "Go to https://www.bestbuy.com. "
            "Search for 'laptop'. "
            "Click on the first product in the results. "
            "Add it to the cart. "
            "Verify that the price of the item matches the price shown in the cart."
        ),
        llm="openai/gpt-4o"  # Use browser-use's built-in OpenAI support
    )
    await agent.run()

if __name__ == "__main__":
    asyncio.run(main())
