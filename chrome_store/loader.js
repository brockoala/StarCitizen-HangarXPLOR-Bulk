(() => {
    if (!/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?account\/pledges\/?$/i.test(location.pathname)) return;
    const billing = document.getElementById('billing');
    if (!billing) return;

    const permissionKey = 'hangarSelectionEnabled';
    const privacyUrl = 'https://github.com/brockoala/StarCitizen-HangarXPLOR-Bulk/blob/codex/chrome-web-store/chrome_store/PRIVACY.md';
    const companionUrl = 'https://chromewebstore.google.com/detail/star-citizen-hangar-xplor/bhkgemjdepodofcnmekdobmmbifemhkc';
    const assets = chrome.runtime.getManifest().web_accessible_resources[0].resources;

    function load() {
        for (const path of assets.filter(path => path.endsWith('.css'))) {
            const style = document.createElement('link');
            style.rel = 'stylesheet';
            style.href = chrome.runtime.getURL(path);
            document.head.append(style);
        }
        for (const name of ['HangarXPLOR.BulkLayout.js', 'HangarXPLOR.Selection.js']) {
            const script = document.createElement('script');
            script.async = false;
            script.src = chrome.runtime.getURL('web_resources/' + name);
            document.head.append(script);
        }
    }

    function link(label, url) {
        const anchor = document.createElement('a');
        anchor.textContent = label;
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        return anchor;
    }

    function showConsent() {
        const panel = document.createElement('section');
        panel.className = 'hangar-selection-consent';
        panel.setAttribute('aria-labelledby', 'hangar-selection-consent-title');

        const heading = document.createElement('h2');
        heading.id = 'hangar-selection-consent-title';
        heading.textContent = 'Enable Hangar Selection Tools';
        const disclosure = document.createElement('p');
        disclosure.textContent = 'Allow this extension to read pledge names, dates, values, and selection state from this hangar to filter and select pledges. Processing stays in this browser. The extension sends no pledge data or search terms to a server.';
        const help = document.createElement('p');
        help.append('Requires ', link('Star Citizen Hangar XPLORer', companionUrl), '. ', link('Privacy policy', privacyUrl));
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Allow on my hangar';
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        status.hidden = true;
        panel.append(heading, disclosure, help, button, status);
        billing.prepend(panel);

        button.addEventListener('click', async event => {
            if (!event.isTrusted) return;
            button.disabled = true;
            try {
                await chrome.storage.local.set({ [permissionKey]: true });
            } catch {
                status.textContent = 'Chrome could not save this setting. Try again.';
                status.hidden = false;
                button.disabled = false;
                return;
            }
            panel.remove();
            load();
        });
    }

    chrome.storage.local.get(permissionKey).then(settings => {
        if (settings[permissionKey] === true) load();
        else showConsent();
    }, showConsent);
})();
