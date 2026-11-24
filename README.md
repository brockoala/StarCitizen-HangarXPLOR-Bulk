# Star Citizen BulkXPLOR modified

This project aims to add Bulk Melting and Gifting functionality to the [HangarXPLOR] plugin.

It helps to improve the default Hangar page at https://robertsspaceindustries.com/account/pledges.

WARNING: This plugin has been split off from the original HangarXPLOR, as it adds functionality which requires your password to work. As such, this plugin WILL ask for your password, when you are melting or gifting ships, but at no stage is this password ever stored, or sent to any non-RSI websites.

Current features include:
* Add bulk Melt button
* Add bulk Gift button

# Installation Instructions

This plugin will only work if [HangarXPLOR](https://github.com/Dwayde/StarCitizen-HangarXPLOR) is already installed.

For this fork in Chrome or Edge, disable the store version of Bulk XPLORer and keep the base Hangar XPLORer enabled. Open the browser's Extensions page and use **Load unpacked** to select this folder.

## Select filtered pledges

Use the hangar search and filters to narrow the list, then choose **Select all shown**. It replaces the selection with the pledges on the current results page, including rows below the fold. Set the page size to **Display All** to select every match at once. **Clear selection** clears selections across all pages. Press Tab from Search to reach the selection controls, or Right Arrow at the end of the query to accept a suggestion. Review the selected pledges before choosing a bulk action.

Open **Date range** under Search to filter by the pledge's **Created** date. Set either or both bounds and choose **Apply dates**. Both endpoints are included, and the range combines with Search and the other hangar filters. Use **Clear dates** to remove it.

Open **Melt value range** to filter by the displayed **Melt Value** in USD. Enter a minimum, a maximum, or both and choose **Apply value**. The endpoints are included, and a zero bound includes pledges listed at $0.00. Use **Clear value** to remove the range.

Turn on **Value bars** to compare Melt Values. Open **Bar scale** to set the USD amounts at which bars start and fill up. Leave the minimum blank to start at $0.00 and the maximum blank to use the highest value shown. These saved settings only affect the bars.

Choose **List**, **Compact list**, or **Compact grid** from the layout control. Drag a box across pledge cards to replace the selection with the cards it touches on the current results page. Hold Shift to add them or Ctrl (Command on macOS) to toggle each card on or off. Press Esc to cancel the drag. Open **Shortcuts** in the floating hangar summary to see all selection shortcuts. Holding Shift or Ctrl shows the current mode in the summary and beside the pointer over the list.

Press **Ctrl+Z** to undo a selection change or **Ctrl+Shift+Z** or **Ctrl+Y** to redo it. Use Command on macOS. History stays in the current hangar tab, and editable fields keep their own shortcuts.

Choose **Export selected** to save a CSV on your device. It writes one row per selected pledge, including off-page and currently filtered-out selections, ships and non-ships. Columns are Pledge ID, Pledge, Type, Created, and Melt Value (USD). The file is saved when you click the button and is not uploaded.

## Hangar Selection Tools for Chrome

The Chrome Web Store edition is a selection-only companion to [Star Citizen Hangar XPLORer](https://chromewebstore.google.com/detail/star-citizen-hangar-xplor/bhkgemjdepodofcnmekdobmmbifemhkc). It includes the selection tools, date filter, layouts, and **Export selected** above. Run `python chrome_store/build.py <output-directory>` to build the store ZIP. To load it locally, extract the ZIP and select the extracted folder in **Load unpacked**.

[Credits](chrome_store/CREDITS.md) · [Privacy policy](chrome_store/PRIVACY.md) · [Store listing](chrome_store/LISTING.md)

# Browser Support 

* [Google Chrome Extension]
* [Firefox Add-On]


# Modified

* This is modified version by /u/Dwayde_Wade. 
* If you have any problems/issues please feel free to contact me. (Discord - dwaydewade, reddit - /u/Dwayde_Wade)
* Also you can ask for new features.

# Changes

* UI and design fixes (Melting window, melting results)
* Fully functional bulk gifting with UI
* Multiple select using Shift-Click
* Select all shown and clear selection under the hangar search
  
# Support

* Referral code in case you need that for registration: STAR-V5T3-P2HR
* If you like extension and want support me, here is donation link: https://www.paypal.com/donate/?hosted_button_id=FE4Z7JYPRN2DN
