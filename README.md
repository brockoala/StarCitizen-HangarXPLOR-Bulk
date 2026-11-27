# Hangar Selection Tools

Filter pledges by **Created date** or **Melt Value**, box-select cards in **Compact Grid**, and export your selection to CSV directly from My Hangar. Works alongside Hangar XPLORer.

[Install](#install) · [Quick guide](#quick-guide) · [Credits](#credits)

![Compact Grid showing 12 matching pledges, two selected cards, and a Shift-drag box adding four more](screenshots/demo/compact-grid.png)

*Shift-drag adds cards to the current selection. Both screenshots use sample pledges.*

## Compare melt values

Narrow the results to a USD range, then turn on **Value bars** to compare the pledges that remain. **Bar scale** sets a separate visual minimum and maximum for the bars.

![Compact List filtered to melt values from $4 to $18, with color-matched amounts and thin relative value bars](screenshots/demo/compact-list.png)

## Install

1. Install and enable the separate base hangar extension. [Star Citizen Hangar XPLORer](https://chromewebstore.google.com/detail/star-citizen-hangar-xplor/bhkgemjdepodofcnmekdobmmbifemhkc)
2. From this checkout, build the Chrome ZIP with `python chrome_store/build.py dist`.
3. Extract the ZIP. In Chrome’s extensions page, enable **Developer mode**, choose **Load unpacked**, and select the extracted folder.
4. Open My Hangar, choose **Allow on my hangar**, then look beneath Search. [Open My Hangar](https://robertsspaceindustries.com/account/pledges)

Use one selection companion per browser profile. This edition runs in your browser and saves CSV exports to your device. [Privacy policy](chrome_store/PRIVACY.md)

## Quick guide

- **Select every match.** Search or filter first, then click **Select all shown**. It replaces your selection with all results on the current page, including rows below the fold. Choose **Display All** to include matches across pages. **Clear selection** clears all pages.
- **Select by dragging.** Choose Compact Grid, then drag a box over the cards. Drag to replace, hold **Shift** to add, or hold **Ctrl** (**Command** on macOS) to toggle cards inside the box. If both modifiers are held, toggle takes priority. Press **Esc** to cancel. Open **Shortcuts** in the floating summary for a reminder.
- **Undo and redo.** Use **Ctrl+Z** and **Ctrl+Shift+Z** or **Ctrl+Y**. Use **Command** on macOS. Selection history is local to the current tab. When editing a field, these keys work in that field.
- **Filter by date or value.** Set either bound or both, then click **Apply dates** or **Apply value**. Both endpoints are inclusive, and filters combine with Search. A melt-value minimum of zero includes $0.00 pledges. Clear each range from its panel.
- **Read the bars.** With **Value bars** on, the default scale runs from $0 to the highest displayed value. Use **Bar scale** to set your own bounds. This only affects the visualization.
- **Export a CSV.** **Export selected** includes every selected pledge, including selections outside the current results or page. Columns are Pledge ID, Pledge, Type, Created, and Melt Value (USD).
- **Navigate from Search.** Press **Tab** to reach the selection controls or **Right Arrow** at the end of the query to accept a suggestion.

## Credits

- **Peter Dolkens** (`alluran`, `dolkensp`) created Hangar XPLORer and the original Bulk XPLORer. Copyright © 2016 Peter Dolkens. [Original project](https://github.com/dolkensp/HangarXPLOR) · [MIT license](LICENSE)
- **Dwayde Wade** (`Dwayde`, `Dwayde_Wade`) maintained the Bulk XPLORer fork and contributed the bulk gifting UI and other improvements. [Upstream fork and history](https://github.com/Dwayde/StarCitizen-HangarXPLOR-Bulk)
- **brockoala** added the selection, filtering, layout, value bars, and export tools in this fork.

This is an independent community project. Star Citizen imagery and marks belong to their respective owners.

[Full package credits](chrome_store/CREDITS.md)
