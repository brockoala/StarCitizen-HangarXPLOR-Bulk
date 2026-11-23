const permissionKey = 'hangarSelectionEnabled';
const reset = document.getElementById('reset-permission');
const status = document.getElementById('permission-status');

chrome.storage.local.get(permissionKey).then(settings => {
    reset.disabled = settings[permissionKey] !== true;
    status.textContent = reset.disabled ? 'Hangar access is off.' : 'Hangar access is on.';
}, () => {
    status.textContent = 'Chrome could not read the setting. Reopen this popup to retry.';
});

reset.addEventListener('click', async () => {
    reset.disabled = true;
    try {
        await chrome.storage.local.remove(permissionKey);
        status.textContent = 'Hangar access is off. Reload any open hangar tabs to apply the change.';
    } catch {
        status.textContent = 'Chrome could not reset the setting. Try again.';
        reset.disabled = false;
    }
});
