var HangarXPLOR = HangarXPLOR || {};

HangarXPLOR.MountBulkLayout = function ({ list, status, shownPledges, selectPledges, loading, signal }) {
    const storageKey = 'bulkxplor.layout';
    const layout = document.createElement('select');
    layout.className = 'bulkxplor-layout__control';
    layout.setAttribute('aria-label', 'Layout');
    layout.title = 'Drag across pledge cards to replace the selection. On release, Ctrl or Command toggles and takes priority; Shift adds.';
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
    status.before(layout);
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
    let drag;
    let suppressClick = false;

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
        const mode = event.ctrlKey || event.metaKey ? 'toggle' : event.shiftKey ? 'add' : 'replace';
        const pledges = shownPledges().filter(pledge => {
            const rect = pledge.getBoundingClientRect();
            return rect.right > left && rect.left < right && rect.bottom > top && rect.top < bottom;
        });
        finish();
        if (pledges.length) selectPledges(pledges, mode);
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
    window.addEventListener('scroll', drawBox, { passive: true, signal });
    window.addEventListener('blur', finish, { signal });
    window.addEventListener('keydown', event => {
        if (!drag || event.key !== 'Escape') return;
        event.preventDefault();
        finish();
    }, { signal });
    signal.addEventListener('abort', finish, { once: true });
};
