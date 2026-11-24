var HangarXPLOR = HangarXPLOR || {};

function mountBulkDock(list, signal) {
    const panel = HangarXPLOR.$bulkUI?.[0];
    if (!panel?.classList.contains('js-bulk-ui') || !panel.parentNode) return;
    panel.classList.add('bulkxplor-dock');

    const clearance = document.createElement('div');
    clearance.className = 'bulkxplor-dock-clearance';
    clearance.setAttribute('aria-hidden', 'true');
    clearance.hidden = true;
    list.after(clearance);

    const shortcuts = document.createElement('details');
    shortcuts.className = 'bulkxplor-dock-shortcuts';
    const summary = document.createElement('summary');
    const activeMode = document.createElement('span');
    activeMode.className = 'bulkxplor-dock-mode';
    summary.append('Shortcuts ', activeMode);
    const hints = document.createElement('div');
    hints.className = 'bulkxplor-dock-hints';
    hints.setAttribute('role', 'group');
    hints.setAttribute('aria-label', 'Selection shortcuts');
    for (const [mode, shortcut, action] of [
        ['replace', 'Drag', 'Replace selection'], ['add', 'Shift + drag', 'Add to selection'],
        ['toggle', 'Ctrl + drag', 'Toggle selection'], ['undo', 'Ctrl + Z', 'Undo'], ['redo', 'Ctrl + Y', 'Redo']
    ]) {
        const row = document.createElement('div');
        row.dataset.shortcut = mode;
        if (mode === 'redo') row.title = 'Ctrl + Shift + Z also redoes selection';
        const key = document.createElement('kbd');
        key.textContent = shortcut;
        const detail = document.createElement('span');
        detail.textContent = action;
        row.append(key, detail);
        hints.append(row);
    }
    shortcuts.append(summary, hints);
    (panel.querySelector(':scope > .inner') || panel).append(shortcuts);

    function fit() {
        if (!list.isConnected || !panel.isConnected) return;
        const available = Math.floor(list.getBoundingClientRect().left) - 10;
        const bottom = available < 150;
        panel.classList.toggle('bulkxplor-dock--bottom', bottom);
        if (!bottom) panel.style.setProperty('--bulkxplor-dock-width', Math.min(available, 184) + 'px');
        const height = panel.offsetHeight;
        clearance.hidden = !bottom || height === 0;
        // Leave room to scroll the last pledge above the bottom dock.
        if (!clearance.hidden) clearance.style.blockSize = (height + 20) + 'px';
    }

    const observer = new ResizeObserver(fit);
    observer.observe(list);
    observer.observe(panel);
    window.addEventListener('resize', fit, { signal });
    signal.addEventListener('abort', () => {
        observer.disconnect();
        clearance.remove();
        shortcuts.remove();
        panel.classList.remove('bulkxplor-dock', 'bulkxplor-dock--bottom');
        panel.style.removeProperty('--bulkxplor-dock-width');
    }, { once: true });
    fit();
    return { hints, activeMode };
}

HangarXPLOR.MountBulkLayout = function ({ list, controls, shownPledges, selectPledges, loading, signal }) {
    const dock = mountBulkDock(list, signal);
    const storageKey = 'bulkxplor.layout';
    const layout = document.createElement('select');
    layout.className = 'bulkxplor-layout__control';
    layout.setAttribute('aria-label', 'Layout');
    layout.title = 'Drag to replace the selection. Hold Shift to add, or Ctrl or Command to toggle cards on or off.';
    for (const [value, label] of [['list', 'List'], ['compact', 'Compact list'], ['grid', 'Compact grid']]) {
        layout.add(new Option(label, value));
    }
    try {
        const savedLayout = localStorage.getItem(storageKey);
        if (Array.from(layout.options).some(option => option.value === savedLayout)) layout.value = savedLayout;
    } catch {
        // Layout stays usable if site storage is unavailable.
    }

    function applyLayout() {
        list.classList.toggle('bulkxplor-layout--compact', layout.value === 'compact');
        list.classList.toggle('bulkxplor-layout--grid', layout.value === 'grid');
    }

    applyLayout();
    controls.append(layout);
    layout.addEventListener('change', () => {
        applyLayout();
        try {
            localStorage.setItem(storageKey, layout.value);
        } catch {
            // The current layout still works without a saved preference.
        }
    }, { signal });

    const root = document.documentElement;
    const marquee = document.createElement('div');
    marquee.className = 'bulkxplor-layout__marquee';
    marquee.setAttribute('aria-hidden', 'true');
    marquee.hidden = true;
    const modifierHint = document.createElement('span');
    modifierHint.className = 'bulkxplor-modifier-hint';
    modifierHint.setAttribute('aria-hidden', 'true');
    modifierHint.hidden = true;
    document.body.append(modifierHint);
    let drag;
    let suppressClick = false;
    let pointer;
    let mode = 'replace';
    let toggleKey = 'Ctrl';

    function selectionMode(event) {
        if (event.ctrlKey || event.metaKey) return 'toggle';
        return event.shiftKey ? 'add' : 'replace';
    }

    function updateModifierHint() {
        if (dock && dock.hints.dataset.mode !== mode) {
            dock.hints.dataset.mode = mode;
            dock.activeMode.textContent = { add: 'Add', toggle: 'Toggle' }[mode] || '';
        }
        const visible = mode !== 'replace' && Boolean(pointer) && (
            Boolean(drag?.active) || list.contains(document.elementFromPoint(pointer.x, pointer.y))
        );
        if (modifierHint.hidden === visible) modifierHint.hidden = !visible;
        if (!visible) return;
        const text = mode === 'add' ? 'Shift · Add to selection' : toggleKey + ' · Toggle selection';
        if (modifierHint.textContent !== text) modifierHint.textContent = text;

        const inset = 4;
        const { width, height } = modifierHint.getBoundingClientRect();
        const right = root.clientWidth - width - inset;
        let left = pointer.x - width / 2;
        let top = pointer.y - height - 12;
        if (top < inset) {
            // Move alongside the pointer when there is no room above it.
            const sideGap = 20;
            left = pointer.x + sideGap <= right ? pointer.x + sideGap : pointer.x - width - sideGap;
            top = pointer.y - height / 2;
        }
        modifierHint.style.left = Math.max(inset, Math.min(left, right)) + 'px';
        modifierHint.style.top = Math.max(inset, Math.min(top, root.clientHeight - height - inset)) + 'px';
    }

    function syncModifier(event) {
        const focused = document.activeElement;
        const editing = focused?.isContentEditable || focused?.closest('input, textarea, select, [role="textbox"], dialog, [role="dialog"], .modals');
        mode = editing ? 'replace' : selectionMode(event);
        toggleKey = event.metaKey && !event.ctrlKey ? 'Command' : 'Ctrl';
        updateModifierHint();
    }

    function box() {
        const startX = drag.pageX - window.scrollX;
        const startY = drag.pageY - window.scrollY;
        return {
            left: Math.min(startX, drag.x),
            top: Math.min(startY, drag.y),
            right: Math.max(startX, drag.x),
            bottom: Math.max(startY, drag.y)
        };
    }

    function drawBox() {
        if (!drag?.active) return;
        const { left, top, right, bottom } = box();
        marquee.style.left = left + 'px';
        marquee.style.top = top + 'px';
        marquee.style.width = (right - left) + 'px';
        marquee.style.height = (bottom - top) + 'px';
    }

    function finish() {
        if (!drag) return;
        const { pointerId, active } = drag;
        drag = null;
        marquee.hidden = true;
        marquee.remove();
        root.classList.remove('bulkxplor-layout--dragging');
        if (list.hasPointerCapture(pointerId)) list.releasePointerCapture(pointerId);
        if (active) suppressClick = true;
        updateModifierHint();
    }

    function start(event) {
        if (drag || loading() || !event.isPrimary || event.button !== 0 ||
            !['mouse', 'pen'].includes(event.pointerType)) return;
        if (event.target.closest('a, button, input, select, textarea, label, summary, [role="button"], [contenteditable]')) return;
        const pledge = event.target.closest('li');
        if (event.target !== list && (!pledge?.filters || pledge.parentElement !== list)) return;
        drag = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            pageX: event.pageX,
            pageY: event.pageY,
            active: false
        };
    }

    function move(event) {
        pointer = event.pointerType === 'touch' ? undefined : { x: event.clientX, y: event.clientY };
        syncModifier(event);
        if (drag?.pointerId !== event.pointerId) return;
        drag.x = event.clientX;
        drag.y = event.clientY;
        if (!drag.active) {
            if (Math.hypot(event.pageX - drag.pageX, event.pageY - drag.pageY) < 6) return;
            drag.active = true;
            list.setPointerCapture(event.pointerId);
            window.getSelection()?.removeAllRanges();
            root.classList.add('bulkxplor-layout--dragging');
            document.body.append(marquee);
            marquee.hidden = false;
            updateModifierHint();
        }
        if (event.cancelable) event.preventDefault();
        drawBox();
    }

    function end(event) {
        if (drag?.pointerId !== event.pointerId) return;
        if (!drag.active || loading() || !list.isConnected) {
            finish();
            return;
        }
        drag.x = event.clientX;
        drag.y = event.clientY;
        const { left, top, right, bottom } = box();
        const pledges = shownPledges().filter(pledge => {
            const rect = pledge.getBoundingClientRect();
            return rect.right > left && rect.left < right && rect.bottom > top && rect.top < bottom;
        });
        finish();
        if (!pledges.length) return;
        selectPledges(pledges, selectionMode(event));
    }

    // A real new pointer press re-enables ordinary clicks after a finished or cancelled drag.
    window.addEventListener('pointerdown', () => { suppressClick = false; }, { capture: true, signal });
    window.addEventListener('click', event => {
        if (!suppressClick || !event.detail) return;
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, { capture: true, signal });
    list.addEventListener('pointerdown', start, { signal });
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', end, { signal });
    window.addEventListener('pointercancel', event => {
        if (drag?.pointerId === event.pointerId) finish();
    }, { signal });
    list.addEventListener('lostpointercapture', event => {
        if (drag?.pointerId === event.pointerId) finish();
    }, { signal });
    list.addEventListener('dragstart', event => {
        if (drag) event.preventDefault();
    }, { signal });
    window.addEventListener('scroll', () => {
        drawBox();
        if (mode !== 'replace') updateModifierHint();
    }, { passive: true, signal });
    window.addEventListener('blur', () => {
        mode = 'replace';
        pointer = undefined;
        finish();
        updateModifierHint();
    }, { signal });
    window.addEventListener('pointerout', event => {
        if (event.relatedTarget) return;
        pointer = undefined;
        updateModifierHint();
    }, { signal });
    window.addEventListener('keyup', syncModifier, { signal });
    document.addEventListener('focusin', syncModifier, { signal });
    window.addEventListener('keydown', event => {
        syncModifier(event);
        if (!drag || event.key !== 'Escape') return;
        event.preventDefault();
        finish();
    }, { signal });
    signal.addEventListener('abort', () => {
        finish();
        modifierHint.remove();
    }, { once: true });
};
