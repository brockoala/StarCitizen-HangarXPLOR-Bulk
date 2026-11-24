# Hangar Selection Tools

- **Category** Workflow & Planning
- **Language** English
- **Distribution** Free, public
- **Icon** `chrome_store/icons/selection-128.png`

## Store description

Hangar Selection Tools helps you sort through a large Star Citizen web hangar. Install and enable the separate Star Citizen Hangar XPLORer extension first. Open your RSI hangar and choose **Allow on my hangar** once to see the controls under Search.

- Filter by the pledge’s Created date. Use a start date, an end date, or both, alongside the existing search and filters.
- Filter by Melt Value in USD using a minimum, a maximum, or both.
- Compare Melt Values visually with **Value bars**. Use **Bar scale** to set the USD amounts at which bars start and fill up. Blank bounds use $0.00 and the highest displayed value.
- Choose **Select all shown** to select every result on the current page, including pledges below the fold. Choose **Display All** in Hangar XPLORer first to include matches across pages.
- Drag a box over pledge cards to replace the selection. Hold Shift while dragging to add to the current selection. Hold Ctrl or Command while dragging to toggle each pledge inside the box on or off. Shift-click to select a range.
- Undo selection changes with Ctrl+Z and redo with Ctrl+Shift+Z or Ctrl+Y. Use Command on macOS. History stays in the current hangar tab, and editable fields keep their own shortcuts.
- Choose **Export selected** to download a CSV with one row per selected pledge, including selections on other pages or outside the current filter.
- Switch between List, Compact list, and Compact grid. Compact list fits pledge details into two lines, while Compact grid lets you box-select several cards at once. Open **Shortcuts** in the floating summary to see selection controls. Hold Shift or Ctrl to see the current mode.

Selection, filtering, and CSV export run locally in your browser. This edition has no bulk melt or gift actions. Use one edition of Bulk XPLORer or Hangar Selection Tools per browser profile.

Peter Dolkens (alluran, GitHub dolkensp) created HangarXPLOR and the original Bulk XPLORer. Dwayde Wade maintained the Bulk XPLORer fork. brockoala added the date, selection, and layout tools for this edition. The original 2016 copyright notice and MIT license are included. Hangar Selection Tools is an independent community project.

Companion extension https://chromewebstore.google.com/detail/star-citizen-hangar-xplor/bhkgemjdepodofcnmekdobmmbifemhkc

## Dashboard fields

**Homepage** https://github.com/brockoala/StarCitizen-HangarXPLOR-Bulk/tree/codex/chrome-web-store

**Privacy policy** https://github.com/brockoala/StarCitizen-HangarXPLOR-Bulk/blob/codex/chrome-web-store/chrome_store/PRIVACY.md

**Single purpose** Help users filter, compare, lay out, select, and export pledges already displayed in their RSI hangar by Hangar XPLORer.

**Storage justification** Store the user's decision to enable the extension on their hangar. Display preferences, including Bar scale minimum and maximum, use browser local storage. Pledge content stays in browser memory.

**Site access justification** The content script is limited to the RSI hangar route. After the user enables the extension, it reads and adjusts pledge content in the current hangar page to support filters, layouts, and selection.

**Remote code** The package uses only bundled code.

**User data** The feature handles website content in the browser after permission. It has no developer collection, transmission, or sharing. Follow the dashboard's wording for the Website content disclosure and certify Limited Use if prompted.

## Reviewer instructions

Install Star Citizen Hangar XPLORer from the linked store listing. Test on an RSI account that has pledges and use an account you control. Open `https://robertsspaceindustries.com/account/pledges`, choose **Allow on my hangar**, then search for a pledge and try **Select all shown** and **Export selected**. Try **Date range** and **Melt value range** using the values displayed on a pledge. Toggle **Value bars**, set separate **Bar scale** minimum and maximum values, and confirm that the visible pledges stay the same. Compare Compact list and Compact grid and hold Shift or Ctrl while dragging a selection to see the mode hint. The toolbar popup shows the credits, privacy policy, and permission reset. All test steps work without making a transaction.

Submit the ZIP through the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/) and add at least one 1280×800 or 640×400 screenshot of the extension in use. Use a test hangar without private account information in the screenshot.
