import os
import sys
import subprocess
from fastapi import HTTPException
import asyncio
from playwright.async_api import async_playwright

def check_python_and_playwright():
    # Check Python version
    if sys.version_info < (3, 7):
        raise HTTPException(status_code=500, detail="Python 3.7+ is required for Playwright automation.")
    # Check Playwright
    try:
        import playwright
    except ImportError:
        raise HTTPException(status_code=500, detail="Playwright is not installed. Please run: pip install playwright && playwright install")
    
async def check_playwright_browsers_async():
    try:
        from playwright.async_api import async_playwright
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            await browser.close()
    except Exception as e:
        import subprocess
        print(f"Playwright browsers not installed or error: {e}. Installing...")
        subprocess.run(["playwright", "install"], check=True)
        print("Playwright browsers installed.")

def save_csv_to_backend(csv_content: str, filename: str = "testmo_test_cases.csv") -> str:
    """Save CSV content to a backend-accessible file with the standardized Testmo headers.
    - Enforces header order and names: Title, Steps, Expected, Priority, Type, Automation Type, User Story, Test Purpose, Folder
    - Reorders incoming columns to match target headers
    - Adds any missing columns as empty strings to keep rows aligned
    """
    out_dir = os.path.join(os.path.dirname(__file__), "testmo_exports")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, filename)

    import csv
    import io

    target_headers = [
        "Title",
        "Steps",
        "Expected",
        "Priority",
        "Type",
        "Automation Type",
        "User Story",
        "Test Purpose",
        "Folder",
    ]

    # Normalize and rewrite CSV content to match target headers
    sio = io.StringIO(csv_content)
    try:
        reader = csv.DictReader(sio)
        rows_out = []
        if reader.fieldnames:
            # Build a case-insensitive header map
            incoming_keys = { (h or "").strip().lower(): h for h in reader.fieldnames }
            for row in reader:
                normalized_row = []
                for h in target_headers:
                    key = h.lower()
                    incoming_key = incoming_keys.get(key)
                    value = row.get(incoming_key, "") if incoming_key is not None else ""
                    # Ensure we write strings only
                    if value is None:
                        value = ""
                    normalized_row.append(str(value))
                rows_out.append(normalized_row)
        else:
            # Fallback to basic reader if DictReader couldn't parse headers
            sio.seek(0)
            basic_reader = list(csv.reader(sio))
            if not basic_reader:
                rows_out = []
            else:
                # Assume first row is header, pad/truncate each row to target length
                data_rows = basic_reader[1:]
                rows_out = [
                    [(r[i] if i < len(r) else "") for i in range(len(target_headers))]
                    for r in data_rows
                ]
    except Exception:
        # Robust fallback: write content as-is but ensure row widths match headers
        sio.seek(0)
        basic_reader = list(csv.reader(sio))
        data_rows = basic_reader[1:] if basic_reader else []
        rows_out = [
            [(r[i] if i < len(r) else "") for i in range(len(target_headers))]
            for r in data_rows
        ]

    # Write standardized CSV
    with open(out_path, "w", encoding="utf-8", newline='') as f:
        writer = csv.writer(f)
        writer.writerow(target_headers)
        writer.writerows(rows_out)

    return out_path


async def upload_csv_to_testmo(testmo_url, username, password, csv_path, project, folder):
    """
    Use Playwright Async API to automate CSV upload to Testmo.
    Args:
        testmo_url: Testmo instance URL
        username: Testmo username
        password: Testmo password
        csv_path: Local path to CSV file
        project: Testmo project name
        folder: Testmo folder name
    Returns:
        str: Result message
    """
    import os
    headless_env = os.getenv("PLAYWRIGHT_HEADLESS", "true").lower()
    headless = False if headless_env == "false" else True

    check_python_and_playwright()
    async with async_playwright() as p:
        try:
            browser = await p.chromium.launch(headless=headless)
            context = await browser.new_context()
            page = await context.new_page()
            # Go to login page
            await page.goto(testmo_url, timeout=60000)
            await page.fill('input[name="email"]', username)
            await page.fill('input[name="password"]', password)
            await page.click('button[type="submit"]')
            await page.wait_for_timeout(5000)

            # Navigate to project
            await page.click(f'text={project}', timeout=10000)
            await page.wait_for_timeout(1000)
            await page.click("text=Repository", timeout=10000)
            await page.wait_for_timeout(1000)
            await page.click(f'text={folder}', timeout=10000)
            await page.wait_for_timeout(1000)

            # Import CSV
            await page.click('button[data-target="repositories--index.importButton"]', timeout=10000)
            await page.wait_for_timeout(1000)
            await page.click("text=Import from CSV", timeout=10000)
            await page.wait_for_timeout(2000)

            # Upload file
            file_input = page.locator('input[type="file"][data-target="fileInput"]')
            await file_input.set_input_files(csv_path)
            await page.wait_for_timeout(2000)

            # Select folder radio
            folder_radio = page.locator('div[data-target="folderModeSub"]')
            await folder_radio.wait_for(state="visible", timeout=10000)
            await folder_radio.click()
            await page.wait_for_timeout(1000)

            # Open folder picker and select folder
            folder_input = page.locator('div[data-target="folderModeSubFolderId"]')
            await folder_input.wait_for(state="visible", timeout=10000)
            await folder_input.click()
            await page.wait_for_timeout(2000)
            await page.wait_for_selector('.tree__node__entry', timeout=10000)
            dialog = page.locator('div.dialog-container--visible[data-dusk-dialog-name="repositories.folders.select_single_dialog"]')
            await dialog.wait_for()
            folder_node = dialog.locator('span.tree__node__entry__title__full', has_text=folder).first
            await folder_node.locator('xpath=../../..').click()
            select_btn = page.locator('button.ui.button.primary[data-target="submitButton"]', has_text="Select folder")
            await select_btn.wait_for(state="visible", timeout=10000)
            await select_btn.click()
            await page.wait_for_timeout(1000)

            # Click Next
            await page.click('button[data-target="nextButton"]')
            await page.wait_for_timeout(2000)

            # Map fields (customize as needed)
            field_mapping = {
                "Title": "Name (required)",
                "Steps": "Steps (Step)",
                "Expected": "Expected Result",
                "Priority": "Priority",
                "Automation Type": "Automation Type",
                "Type": "Type",
                "User Story": "User Story",
                "Test Purpose": "Test Purpose",
                "Folder": "Folder (required)"
            }
            await page.wait_for_selector("tr[data-key]", timeout=10000)
            rows = page.locator("tr[data-key]")
            count = await rows.count()
            for i in range(count):
                row = rows.nth(i)
                label_text = await row.locator("td").first.inner_text()
                for csv_field, dropdown_value in field_mapping.items():
                    if csv_field in label_text:
                        dropdown = row.locator(".table__field__dropdown .dropdown")
                        await dropdown.click()
                        popup_menu = page.locator(".dropdown__popup__menu")
                        await popup_menu.wait_for(state="visible", timeout=5000)
                        # For Type, map to the Testmo field "Type"
                        if csv_field == "Type":
                            option = popup_menu.locator('.dropdown__items__row[data-label="Type"]')
                        else:
                            option = popup_menu.locator(f'.dropdown__items__row[data-label="{dropdown_value}"]')
                        await option.click()
                        await page.wait_for_timeout(300)
                        break

            # Click Next and Import
            await page.locator('button.ui.button.primary[data-target="nextButton"]').click()
            await page.wait_for_timeout(1000)
            next_button = page.locator('button.ui.button.primary[data-target="nextButton"][data-action="click->doNext"]')
            await next_button.wait_for(state="visible")
            await next_button.click()
            await page.wait_for_timeout(1000)
            import_button = page.locator('button.ui.button.primary[data-target="submitButton"][data-action="click->doSubmit"]')
            await import_button.wait_for(state="visible")
            await import_button.click()
            await page.wait_for_selector('.repos-csv-import-progress-dialog[data-target="progress"]', timeout=20000)
            close_button = page.locator('button[data-target="closeButton"]')
            await close_button.wait_for(state="visible", timeout=20000)
            # Take screenshot before closing browser for audit/debug
            await page.screenshot(path="testmo_upload_success.png")
            # Wait for the progress dialog to indicate completion before clicking Close
            await page.wait_for_selector('.repos-csv-import-progress-dialog[data-target="progress"].repos-csv-import-progress-dialog--done', timeout=60000)
            # Wait until the Close button is enabled
            import time
            start = time.time()
            timeout = 40  # seconds
            while True:
                if await close_button.is_enabled():
                    break
                if time.time() - start > timeout:
                    raise Exception("Close button not enabled after 40 seconds")
                await page.wait_for_timeout(500)
            await close_button.click()
            await page.wait_for_timeout(2000)
            await browser.close()
            return "CSV uploaded to Testmo successfully."
        except Exception as e:
            # Save screenshot for any error
            try:
                await page.screenshot(path="testmo_error.png")
            except Exception:
                pass
            raise HTTPException(status_code=500, detail=f"Playwright upload failed: {e}")

# This file is intended to be imported and called from a FastAPI endpoint.
