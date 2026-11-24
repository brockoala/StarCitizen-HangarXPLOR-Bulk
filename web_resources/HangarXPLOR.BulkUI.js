
var HangarXPLOR = HangarXPLOR || {};

var auto_refresh = true;

HangarXPLOR.BulkEnabled = true;

// Select rendered pledge rows using the same flags and highlights as a normal row click.
(function () {
    let toolbar;
    let stopWatching = () => {};
    const valueBarsKey = 'bulkxplor.valueBars';
    const valueScaleKey = 'bulkxplor.valueScale';
    const valueMeters = new WeakMap();
    let showValueBars = false;
    try {
        showValueBars = localStorage.getItem(valueBarsKey) === '1';
    } catch {
        // Value bars are still available when site storage is blocked.
    }

    const dateMonths = 'january february march april may june july august september october november december'.split(' ');
    const pledgeDates = new WeakMap();
    const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
    const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
    const ranges = [
        {
            id: 'date', filter: 'BulkXPLORCreatedDate', name: 'Date range',
            hint: 'Filter by the pledge’s Created date', type: 'date',
            labels: ['Start date', 'End date'], apply: 'Apply dates', clear: 'Clear dates',
            invalidInput: 'Enter a valid date.', invalidOrder: 'End date must be on or after the start date.',
            pledgeValue: calendarDay, format: value => dates.format(new Date(value + 'T00:00:00Z')),
            start: null, end: null
        },
        {
            id: 'value', filter: 'BulkXPLORMeltValue', name: 'Melt value range',
            hint: 'Filter by the pledge’s Melt Value in USD', type: 'number',
            labels: ['Minimum (USD)', 'Maximum (USD)'], apply: 'Apply value', clear: 'Clear value',
            invalidInput: 'Enter a nonnegative USD amount with up to two decimal places.',
            invalidOrder: 'Maximum must be equal to or greater than minimum.',
            pledgeValue: pledgeCents, format: value => dollars.format(value / 100),
            start: null, end: null
        }
    ];
    const valueScale = {
        id: 'bar-scale', name: 'Bar scale', hint: 'Set the Value bars scale without filtering pledges', type: 'number',
        labels: ['Bar minimum (USD)', 'Bar maximum (USD)'], placeholders: ['0.00', 'Highest shown'],
        apply: 'Apply scale', clear: 'Reset scale',
        invalidInput: 'Enter a nonnegative USD amount with up to two decimal places.',
        invalidOrder: 'Maximum must be greater than minimum.',
        format: value => dollars.format(value / 100),
        requireSpan: true, keepLabel: true, start: null, end: null
    };
    try {
        const saved = JSON.parse(localStorage.getItem(valueScaleKey));
        if (Array.isArray(saved) && saved.length === 2 && saved.every(value =>
            value === null || (Number.isSafeInteger(value) && value >= 0))) {
            const [start, end] = saved;
            if (end === null || end > (start ?? 0)) {
                valueScale.start = start;
                valueScale.end = end;
            }
        }
    } catch {
        // Invalid or unavailable storage leaves the scale on automatic.
    }
    let rangeFilterHook;

    function calendarDay(pledge) {
        if (pledgeDates.has(pledge)) return pledgeDates.get(pledge);
        const column = pledge.querySelector?.('.date-col:not(.melt-col)');
        const raw = column?.querySelector('time[datetime]')?.getAttribute('datetime') ??
            column?.textContent.replace(/^\s*Created:\s*/i, '').trim() ?? '';
        const iso = raw.match(/^(\d{4}-\d{2}-\d{2})(?:$|T)/);
        const english = raw.match(/^([a-z]+)\s+(\d{1,2}),\s+(\d{4})$/i);
        let date = iso?.[1] ?? '';
        if (english) {
            const monthName = english[1].toLowerCase();
            const month = dateMonths.findIndex(name => name === monthName || name.slice(0, 3) === monthName) + 1;
            if (month) date = english[3] + '-' + String(month).padStart(2, '0') + '-' + english[2].padStart(2, '0');
        }
        // UTC round-trip rejects impossible calendar dates without shifting the displayed day.
        const parsed = new Date(date + 'T00:00:00Z');
        if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) date = null;
        pledgeDates.set(pledge, date);
        return date;
    }

    function toCents(amount) {
        const cents = Math.round(amount * 100);
        return Number.isFinite(amount) && amount >= 0 && Number.isSafeInteger(cents) ? cents : null;
    }

    function pledgeCents(pledge) {
        if (typeof pledge.pledge_cost !== 'string') return toCents(pledge.melt_value);
        // The base extension converts unavailable amounts to zero. Use the displayed value when present.
        const match = pledge.pledge_cost.trim().match(/^\$?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*(?:USD)?$/i);
        return match ? toCents(Number(match[1].replaceAll(',', ''))) : null;
    }

    function csvText(value) {
        let text = String(value ?? '');
        // Quoting alone does not stop spreadsheet apps from evaluating a text cell.
        if (/^(?:[\u0000-\u001F\u007F]|\s*[=+\-@＝＋－＠])/.test(text)) text = "'" + text;
        return '"' + text.replaceAll('"', '""') + '"';
    }

    function downloadSelectedCsv(pledges) {
        if (!pledges.length) return;
        const lines = ['Pledge ID,Pledge,Type,Created,Melt Value (USD)'];
        for (const pledge of pledges) {
            const id = Number.isFinite(pledge.pledge_id) ? pledge.pledge_id : pledge.querySelector('.js-pledge-id')?.value;
            const name = pledge.pledge_name || pledge.displayName || pledge.sortName || pledge.querySelector('.title-col h3')?.textContent.trim();
            const cents = pledgeCents(pledge);
            const fields = [id, name, pledge.pledge_type, calendarDay(pledge)].map(csvText);
            fields.push(cents === null ? '' : (cents / 100).toFixed(2));
            lines.push(fields.join(','));
        }

        const file = new Blob(['\uFEFF', lines.join('\r\n'), '\r\n'], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'selected-pledges.csv';
        link.hidden = true;
        try {
            document.body.append(link);
            link.click();
        } finally {
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
    }

    function updateValueMeters(shown) {
        if (!showValueBars) return;

        const values = new Map();
        let highest = 0;
        for (const pledge of shown) {
            const value = pledgeCents(pledge);
            values.set(pledge, value);
            if (value !== null) highest = Math.max(highest, value);
        }
        const minimum = valueScale.start ?? 0;
        const maximum = valueScale.end ?? highest;

        for (const [pledge, value] of values) {
            const row = pledge.querySelector(':scope > .row');
            if (!row) continue;
            let meter = valueMeters.get(row);
            if (value === null) {
                if (meter) {
                    meter.remove();
                    valueMeters.delete(row);
                    row.style.removeProperty('--bulkxplor-value-ratio');
                }
                continue;
            }
            if (meter?.parentNode !== row) {
                meter = document.createElement('span');
                meter.className = 'bulkxplor-value-meter';
                meter.setAttribute('aria-hidden', 'true');
                row.append(meter);
                valueMeters.set(row, meter);
            }
            const fill = maximum > minimum ? Math.max(0, Math.min(1, (value - minimum) / (maximum - minimum))) : 0;
            const ratio = String(fill);
            // Only write changed ratios because the list observer watches style changes.
            if (row.style.getPropertyValue('--bulkxplor-value-ratio') !== ratio) {
                row.style.setProperty('--bulkxplor-value-ratio', ratio);
            }
        }
    }

    function connectRangeFilters() {
        if (HangarXPLOR.Filter === rangeFilterHook) return;
        const original = HangarXPLOR.Filter;
        rangeFilterHook = function (pledges, filter) {
            const range = ranges.find(range => range.filter === filter);
            if (!range) return original.apply(this, arguments);
            const { start, end, pledgeValue } = range;
            if (start === null && end === null) return pledges;
            return pledges.filter(pledge => {
                const value = pledgeValue(pledge);
                return value !== null && (start === null || value >= start) && (end === null || value <= end);
            });
        };
        HangarXPLOR.Filter = rangeFilterHook;
    }

    function mountRange(range, toolbar, controls, button, onApply, signal) {
        const toggle = button(range.name, 'bulkxplor-date__toggle');
        toggle.title = range.hint;
        const panel = document.createElement('div');
        panel.className = 'bulkxplor-date__panel';
        panel.id = 'bulkxplor-' + range.id + '-panel';
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-controls', panel.id);

        if (range.filter) {
            const filter = document.createElement('input');
            filter.type = 'hidden';
            filter.className = 'js-custom-filter';
            filter.value = range.filter;
            toolbar.append(filter);
        }

        const message = document.createElement('p');
        message.id = 'bulkxplor-' + range.id + '-message';
        message.className = 'bulkxplor-date__message';
        message.setAttribute('role', 'status');
        message.hidden = true;

        function field(label, value, placeholder) {
            const wrapper = document.createElement('label');
            wrapper.className = 'bulkxplor-date__field';
            const input = document.createElement('input');
            input.type = range.type;
            if (range.type === 'number') {
                input.min = '0';
                input.step = '0.01';
                input.inputMode = 'decimal';
            }
            if (value !== null) input.value = range.type === 'number' ? String(value / 100) : value;
            if (placeholder) input.placeholder = placeholder;
            wrapper.append(label, input);
            panel.append(wrapper);
            return input;
        }

        const from = field(range.labels[0], range.start, range.placeholders?.[0]);
        const to = field(range.labels[1], range.end, range.placeholders?.[1]);
        const apply = button(range.apply, 'bulkxplor-selection__button--primary');
        const clear = button(range.clear);
        const actions = document.createElement('div');
        actions.className = 'bulkxplor-date__actions';
        actions.append(apply, clear);
        panel.append(actions, message);
        controls.append(toggle);
        toolbar.append(panel);

        function updateToggle() {
            const { start, end, format } = range;
            let summary = '';
            if (start !== null && end !== null) {
                summary = start === end ? format(start) : format(start) + ' – ' + format(end);
            } else if (start !== null) {
                summary = 'From ' + format(start);
            } else if (end !== null) {
                summary = 'Through ' + format(end);
            }
            toggle.textContent = range.keepLabel ? range.name : summary || range.name;
            toggle.setAttribute('aria-label', summary ? range.name + ': ' + summary : range.name);
            toggle.dataset.active = String(Boolean(summary));
        }

        function setError(text, field) {
            message.hidden = !text;
            message.textContent = text;
            for (const input of [from, to]) {
                input.removeAttribute('aria-invalid');
                input.removeAttribute('aria-describedby');
            }
            if (field) {
                field.setAttribute('aria-invalid', 'true');
                field.setAttribute('aria-describedby', message.id);
                field.focus();
            }
        }

        function read(input) {
            if (!input.value) return null;
            if (range.type === 'number') return toCents(input.valueAsNumber);
            return input.value.length === 10 ? input.value : null;
        }

        function applyRange() {
            const bounds = [from, to].map(input => ({ input, value: read(input) }));
            const invalid = bounds.find(({ input, value }) => !input.validity.valid || (input.value && value === null));
            if (invalid) {
                setError(range.invalidInput, invalid.input);
                return;
            }
            const [{ value: start }, { value: end }] = bounds;
            const floor = range.requireSpan ? start ?? 0 : start;
            if (floor !== null && end !== null && (floor > end || (range.requireSpan && floor === end))) {
                setError(range.invalidOrder, to);
                return;
            }
            setError('');
            range.start = start;
            range.end = end;
            updateToggle();
            onApply();
        }

        toggle.addEventListener('click', () => {
            panel.hidden = !panel.hidden;
            toggle.setAttribute('aria-expanded', String(!panel.hidden));
        }, { signal });
        apply.addEventListener('click', applyRange, { signal });
        clear.addEventListener('click', () => {
            from.value = '';
            to.value = '';
            applyRange();
        }, { signal });
        panel.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                panel.hidden = true;
                toggle.setAttribute('aria-expanded', 'false');
                toggle.focus();
                return;
            }
            if (event.key !== 'Enter' || !event.target.matches('input')) return;
            event.preventDefault();
            event.stopPropagation();
            applyRange();
        }, { signal });
        panel.addEventListener('input', () => setError(''), { signal });
        updateToggle();
    }

    function updateSelection(pledge, selected) {
        pledge.filters.is_selected = selected;
        for (const row of pledge.querySelectorAll('.row')) {
            row.classList.toggle('js-selected', selected);
        }
    }

    function mount() {
        const input = document.getElementById('searchInput');
        const search = input?.closest('.js-custom-search-wrapper');
        const list = HangarXPLOR.$list?.[0];
        const bulkPanel = HangarXPLOR.$bulkUI?.$inner?.[0];
        if (!search || !list || !bulkPanel || typeof HangarXPLOR.RefreshBulkUI !== 'function' ||
            typeof HangarXPLOR.Filter !== 'function') return;

        stopWatching();
        const listeners = new AbortController();
        const observer = new MutationObserver(updateControls);
        const undoHistory = [];
        const redoHistory = [];
        let lastSelection;
        stopWatching = () => {
            listeners.abort();
            observer.disconnect();
        };

        toolbar = document.createElement('div');
        toolbar.className = 'bulkxplor-selection';
        const controls = document.createElement('div');
        controls.className = 'bulkxplor-selection__controls';
        const settings = document.createElement('div');
        settings.className = 'bulkxplor-selection__settings';
        const selectionActions = controlGroup('actions', 'Selection actions');
        const filters = controlGroup('filters', 'Range filters');
        const view = controlGroup('view', 'Display options');
        const bars = document.createElement('div');
        bars.className = 'bulkxplor-selection__bar-controls';

        const select = button('Select all shown', 'bulkxplor-selection__button--primary');
        const clear = button('Clear selection');
        const exportSelected = button('Export selected');
        exportSelected.title = 'Download a CSV of selected pledges across all pages';
        const valueBars = button('Value bars');
        valueBars.title = 'Compare Melt Values on this results page using Bar scale';
        const status = document.createElement('span');
        status.className = 'bulkxplor-selection__status';
        status.title = 'Undo selection with Ctrl+Z. Redo with Ctrl+Shift+Z or Ctrl+Y. Use Command on macOS.';
        status.setAttribute('role', 'status');
        selectionActions.append(select, clear, exportSelected);
        settings.append(filters, view);
        controls.append(selectionActions, settings, status);
        toolbar.append(controls);
        search.after(toolbar);

        connectRangeFilters();
        for (const range of ranges) mountRange(range, toolbar, filters, button, applyFilters, listeners.signal);
        HangarXPLOR.MountBulkLayout?.({
            list, controls: view, shownPledges, loading, signal: listeners.signal,
            selectPledges(pledges, mode) {
                if (mode === 'add' || mode === 'toggle') {
                    for (const pledge of pledges) updateSelection(pledge, mode === 'add' || !pledge.filters.is_selected);
                    refreshSelection();
                    return;
                }
                replaceSelection(pledges);
            }
        });
        view.append(bars);
        bars.append(valueBars);
        mountRange(valueScale, toolbar, bars, button, applyValueScale, listeners.signal);
        updateValueBarsVisibility();
        valueBars.addEventListener('click', () => {
            showValueBars = !showValueBars;
            try {
                localStorage.setItem(valueBarsKey, showValueBars ? '1' : '0');
            } catch {
                // The current hangar can still show or hide the bars.
            }
            updateValueBarsVisibility();
            updateControls();
        }, { signal: listeners.signal });

        function updateValueBarsVisibility() {
            valueBars.setAttribute('aria-pressed', String(showValueBars));
            list.classList.toggle('bulkxplor-values-visible', showValueBars);
        }

        function applyFilters() {
            connectRangeFilters();
            HangarXPLOR._pageNo = 1;
            render();
        }

        function applyValueScale() {
            try {
                localStorage.setItem(valueScaleKey, JSON.stringify([valueScale.start, valueScale.end]));
            } catch {
                // The scale still applies for this hangar tab.
            }
            updateControls();
        }

        function controlGroup(type, label) {
            const group = document.createElement('div');
            group.className = 'bulkxplor-selection__group bulkxplor-selection__group--' + type;
            group.setAttribute('role', 'group');
            group.setAttribute('aria-label', label);
            return group;
        }

        function button(label, modifier) {
            const control = document.createElement('button');
            control.type = 'button';
            control.className = 'bulkxplor-selection__button';
            if (modifier) control.classList.add(modifier);
            control.textContent = label;
            return control;
        }

        function shownPledges() {
            // Layout boxes include rows below the fold and exclude display:none ancestors.
            return Array.from(list.children).filter(pledge =>
                pledge.matches('li') && pledge.filters && !pledge.hidden &&
                pledge.getClientRects().length && getComputedStyle(pledge).visibility === 'visible'
            );
        }

        function loading() {
            return bulkPanel.classList.contains('loading') || bulkPanel.classList.contains('still-loading');
        }

        function selectedPledges() {
            return HangarXPLOR._inventory.filter(pledge => pledge.filters?.is_selected);
        }

        function sameSelection(pledges, snapshot) {
            return pledges.length === snapshot.size && pledges.every(pledge => snapshot.has(pledge));
        }

        function rememberSelection(selected) {
            if (lastSelection && sameSelection(selected, lastSelection)) return;
            if (lastSelection) {
                undoHistory.push(lastSelection);
                if (undoHistory.length > 40) undoHistory.shift();
                redoHistory.length = 0;
            }
            lastSelection = new Set(selected);
        }

        function stepSelectionHistory(backward) {
            rememberSelection(selectedPledges());
            const from = backward ? undoHistory : redoHistory;
            const to = backward ? redoHistory : undoHistory;
            while (from.length) {
                const snapshot = from.pop();
                const available = HangarXPLOR._inventory.filter(pledge => pledge.filters && snapshot.has(pledge));
                if (sameSelection(available, lastSelection)) continue;
                to.push(lastSelection);
                lastSelection = new Set(available);
                replaceSelection(lastSelection);
                return true;
            }
            return false;
        }

        function updateControls() {
            const shown = new Set(shownPledges());
            updateValueMeters(shown);
            const selected = selectedPledges();
            rememberSelection(selected);
            const offPage = selected.filter(pledge => !shown.has(pledge)).length;
            const failed = bulkPanel.querySelector('#loadingstatus .amount')?.textContent === 'Error';
            let message = shown.size + ' shown, ' + selected.length + ' selected';
            if (offPage) message += ', ' + offPage + ' outside these results';
            if (loading()) message += failed ? ' · Hangar load failed. Refresh to retry.' : ' · Loading hangar…';
            if (status.textContent !== message) status.textContent = message;
            select.disabled = loading() || shown.size === 0;
            clear.disabled = selected.length === 0;
            exportSelected.disabled = selected.length === 0;
        }

        function render() {
            HangarXPLOR.Render();
            HangarXPLOR.RefreshPager();
        }

        function syncSearch() {
            if (input.value === HangarXPLOR._searchTerm) return;
            HangarXPLOR._pageNo = 1;
            render();
        }

        function refreshSelection() {
            if (Array.from(document.querySelectorAll('.js-custom-filter')).some(
                filter => filter.value === 'IsSelected' || filter.value === '!IsSelected'
            )) render();
            HangarXPLOR.RefreshBulkUI();
            updateControls();
        }

        function replaceSelection(pledges) {
            const targets = new Set(pledges);
            for (const pledge of HangarXPLOR._inventory) {
                if (pledge.filters) updateSelection(pledge, targets.has(pledge));
            }
            refreshSelection();
        }

        select.addEventListener('click', () => {
            syncSearch();
            const shown = shownPledges();
            if (!loading() && shown.length) replaceSelection(shown);
        }, { signal: listeners.signal });
        clear.addEventListener('click', () => replaceSelection([]), { signal: listeners.signal });
        exportSelected.addEventListener('click', () => downloadSelectedCsv(selectedPledges()), { signal: listeners.signal });

        window.addEventListener('keydown', event => {
            if (event.defaultPrevented || event.isComposing || event.altKey || (!event.ctrlKey && !event.metaKey)) return;
            const key = event.key.toLowerCase();
            if (key !== 'z' && (key !== 'y' || event.shiftKey)) return;
            const target = event.composedPath()[0];
            if (target?.isContentEditable || target?.closest?.('input, textarea, select, [role="textbox"], .modals, [role="dialog"]')) return;
            if (loading() || document.documentElement.classList.contains('bulkxplor-layout--dragging')) return;
            const dialogs = document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"], .modals #gift, .modals #reclaim');
            if (Array.from(dialogs).some(dialog => dialog.getClientRects().length && getComputedStyle(dialog).visibility === 'visible')) return;
            if (stepSelectionHistory(key === 'z' && !event.shiftKey)) event.preventDefault();
        }, { signal: listeners.signal });

        // The companion listens to keyup only and uses Tab for autocomplete.
        input.addEventListener('input', syncSearch, { signal: listeners.signal });
        input.addEventListener('keyup', event => {
            if (input.value === HangarXPLOR._searchTerm) event.stopImmediatePropagation();
        }, { capture: true, signal: listeners.signal });
        input.addEventListener('keydown', event => {
            if (event.key === 'Tab') event.stopImmediatePropagation();
            if (event.key !== 'ArrowRight' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
            if (!input.value || input.selectionStart !== input.value.length || input.selectionEnd !== input.value.length) return;
            const suggestion = HangarXPLOR._suggestion;
            if (!suggestion || suggestion === input.value || !suggestion.toLowerCase().includes(input.value.toLowerCase())) return;
            event.preventDefault();
            input.value = suggestion;
            syncSearch();
        }, { capture: true, signal: listeners.signal });

        let anchor;
        list.addEventListener('click', event => {
            const pledge = event.target.closest('li');
            if (!pledge?.filters || pledge.parentElement !== list) return;
            const action = event.target.closest('a, button, input, select, textarea, label');
            if (action && pledge.contains(action)) {
                if (event.shiftKey) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                return;
            }

            const previous = anchor;
            anchor = pledge;
            if (!event.shiftKey || previous?.parentElement !== list) return;
            const shown = shownPledges();
            const start = shown.indexOf(previous);
            const end = shown.indexOf(pledge);
            if (start === -1 || end === -1) return;

            event.preventDefault();
            event.stopPropagation();
            const selected = !pledge.filters.is_selected;
            for (const row of shown.slice(Math.min(start, end), Math.max(start, end) + 1)) {
                updateSelection(row, selected);
            }
            refreshSelection();
        }, { capture: true, signal: listeners.signal });

        observer.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
        observer.observe(bulkPanel, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        updateControls();
    }

    new MutationObserver(() => {
        if (!toolbar?.isConnected) mount();
    }).observe(document.body, { childList: true, subtree: true });
    mount();
})();


HangarXPLOR._callbacks = HangarXPLOR._callbacks || {};

HangarXPLOR._callbacks.Gift = function (e) {
    e.preventDefault();
    var items = HangarXPLOR._giftable.slice();
    if (!items.length) return;

    window.Main.closeModal();
    var data = {
        item_name: items.length + (items.length === 1 ? ' item' : ' items'),
        items: items,
    };

    var modal = HangarXPLOR.BulkUI.modal = new RSI.Lightbox({
        content: window.Main.renderTemplate("#tpl_gift_bulk", data),
        class_name: 'modals',
        noclose_btn: true
    });
    
    modal.holder.find(".panes").css({ left: '0px' });

    if (items.some(pledge => pledge.filters.is_package)) {
        $('#gift .panes .pane.step1').show();
        $('#gift .panes .pane.step2').hide();
    } else {
        $('#gift .panes .pane.step1').hide();
        $('#gift .panes .pane.step2').show();
    }

    modal.holder.find('form[name=gift-bulk]').on('submit', { items, modal }, HangarXPLOR._callbacks.GiftConfirm);

    modal.fadeIn(300);
}

HangarXPLOR._callbacks.GiftConfirm = function (e) {

    //alert("Coming soon...")
    //return;

     e.preventDefault();
     if (!e.data || e.data.started) return;
     e.data.started = true;
     var { items, modal } = e.data;
     var totalCallbacks = items.length;
     var totalSuccess = 0;
     var totalError = 0;
     //var gifted = '';
     //var errors = '';
     let errors = document.createElement("ul");
     let gifted = document.createElement("ul");
 
     $('#gift .panes').hide();
     $('#gift form[name=gift-bulk]').css({'overflow':'auto', "max-height":"500px"});

     $('#reclaim .js-error-message').empty();
     $('#reclaim .js-error-message').hide();
     $('#reclaim .js-success-message').empty();
     $('#reclaim .js-success-message').hide();
     $('#gift .js-error-message').empty();
     $('#gift .js-error-message').hide();
     $('#gift .js-success-message').empty();
     $('#gift .js-success-message').hide();

     giftNext();

     function giftNext() {
        var pledge = items[totalCallbacks - 1];

        try {
            $.ajax({
                url: '/api/account/giftPledge',
                method: 'POST',
                data: {
                    current_password: $('input[name=current_password]', modal.holder).val(),
                    email: $('input[name=gift_email]', modal.holder).val(),
                    name: $('input[name=gift_name]', modal.holder).val(),
                    pledge_id: pledge.pledge_id
                },
                headers: { 'X-Rsi-Token': $.cookie('Rsi-Token') },
                error: function(data) {
                    if (--totalCallbacks > 0) {
                        setTimeout(function () { giftNext(); }, 3000);
                    }
                },
                success: function (result) {
                    if (!result.success) {
                        totalError++;
                        let msg = document.createElement('li');
                        if(result.msg.includes("<strong>")) {
                            let errormsg = document.createElement('strong');
                            var subString = result.msg.substring(
                                result.msg.indexOf("<strong>") + 8, 
                                result.msg.indexOf("</strong>")
                              );
                            errormsg.textContent = subString;
                            msg.textContent = pledge.pledge_name + ' - ' + 
                              result.msg.substring(
                                0, 
                                result.msg.indexOf("<strong>")
                              ) + " ";
                            msg.append(errormsg);
                            msg.textContent += result.msg.substring(
                                result.msg.indexOf("</strong>") + 9, 
                                result.msg.length
                              );
                            errors.append(errormsg);
                        } else {
                            msg.textContent = pledge.pledge_name + ' - ' + result.msg;
                        }
                        errors.append(msg);
                        //errors += '<li>' + pledge.pledge_name + ' - ' + result.msg + '</li>';
                        console.log(`Failed to gift ${pledge.pledge_name} (${pledge.pledge_id}) for the following reason: \n%c${result.msg}`, "color:red; font-size:16px");     
                    } else {
                        totalSuccess++;
                        
                        console.log(`Succesfull gifted ${pledge.pledge_name}. %c!`, "color:green; font-size:16px");
                        let msg = document.createElement('li');
                        msg.textContent = pledge.pledge_name;
                        gifted.append(msg);
                        //gifted += '<li>' + pledge.pledge_name + '</li>';
                    }
    
                    if (--totalCallbacks > 0) {
                        setTimeout(function () { giftNext(); }, 3000);
                    } else {
                        if(totalSuccess > 0) {
                            auto_refresh = document.getElementById('auto_refresh_gift').checked;
                            if(auto_refresh || auto_refresh == "true" || auto_refresh == 1 || auto_refresh == "1") {
                                setTimeout(function () {
                                    document.location.reload();
                                }, 3000);
                            } else {
                                setTimeout(function () { 
                                    if (confirm("Refresh page now?") == true) {
                                        setTimeout(function () {
                                            document.location.reload();
                                        }, 3000);
                                    } else {
                                        setTimeout(function () {
                                            if (confirm("Refresh page now? (Don't forget after gifting its required for hangar reloading)") == true) {
                                                document.location.reload();
                                            } else {
                                                 setTimeout(function () { 
                                                    if (confirm("Refresh page now? (Page will be auto-refreshed in 60 seconds if cancel now)") == true) {
                                                        document.location.reload();
                                                    } else {
                                                        setTimeout(function () {
                                                            document.location.reload();
                                                        }, 60000);
                                                    }
                                                 }, 10000);
                                            }
                                         }, 10000);
                                    }
                                }, 5000);
                            }
                        }
                    }
                    
                    if (totalSuccess > 0) {
                        //$('#gift .js-success-message').html('');
                        $('#gift .js-success-message').empty();
                        let txt = document.createElement("div");
                        txt.textContent = "Your gifted ";
                        let strong = document.createElement("strong");
                        strong.textContent = totalSuccess;
                        txt.append(strong);
                        txt.textContent += " items!";
                        txt.append(gifted);
                        $('#gift .js-success-message').append(txt).fadeIn(300);
                        //$('#gift .js-success-message').html("Your gifted <strong>" + totalSuccess + "</strong> items!" + '<ul>' + gifted + '</ul>').fadeIn(300);
                    } else {
                        $('#gift .js-success-message').empty();
                        $('#gift .js-success-message').hide();
                    }
    
                    if (totalError > 0) {
                        //$('#gift .js-error-message').html('');
                        $('#gift .js-error-message').empty();
                        let txt = document.createElement("div");
                        txt.textContent = 'There were errors completing your request.';
                        txt.append(errors);
                        $('#gift .js-error-message').append(txt);
                        //$('#gift .js-error-message').html('There were errors completing your request. <ul>' + errors + '</ul>').fadeIn(300);
                        $('#gift .js-error-message').fadeIn(300);
                    } else {
                        $('#gift .js-error-message').empty();
                        $('#gift .js-error-message').hide();
                    }
    
                    modal.resizeCurrent();
                }
            });
        } catch (e) {
            if (--totalCallbacks > 0) {
                setTimeout(function () { giftNext(); }, 3000);
            }
        }

        
     }
}

function confirm_alert(type) {

    if(type == "GIFT") {
        $('#gift .panes .pane.step1').fadeOut(300);
        $('#gift .panes .pane.step2').fadeIn(300);
    }
    
    if(type == "RECLAIM") {
        $('#reclaim .panes .pane.step1').fadeOut(300);
        $('#reclaim .panes .pane.step2').fadeIn(300);
    }
}
HangarXPLOR._callbacks.Melt = function (e) {
    e.preventDefault();
    var items = HangarXPLOR._meltable.slice();
    if (!items.length) return;

    window.Main.closeModal();
    var data = {
        item_price: '$' + items.reduce((total, pledge) => total + pledge.melt_value, 0)
            .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        item_name: items.length + (items.length === 1 ? ' item' : ' items'),
        items: items,
    };

    var modal = HangarXPLOR.BulkUI.modal = new RSI.Lightbox({
        content: window.Main.renderTemplate("#tpl_reclaim_bulk", data),
        class_name: 'modals',
        noclose_btn: true
    });

    modal.holder.find(".panes").css({ left: '0px' });

    if (items.some(pledge => pledge.filters.is_package)) {
        $('#reclaim .panes .pane.step1').show();
        $('#reclaim .panes .pane.step2').hide();
    } else {
        $('#reclaim .panes .pane.step1').hide();
        $('#reclaim .panes .pane.step2').show();
    }


    modal.holder.find('form[name=reclaim-bulk]').on('submit', { items, modal }, HangarXPLOR._callbacks.MeltConfirm);

    modal.fadeIn(300);
}

HangarXPLOR._callbacks.MeltConfirm = function (e) {
    e.preventDefault();
    if (!e.data || e.data.started) return;
    e.data.started = true;
    var { items, modal } = e.data;
    var totalCallbacks = items.length;
    var totalSuccess = 0;
    var totalError = 0;
    var totalMelt = 0;
    //var melted = '';
    //var errors = '';
    let errors = document.createElement("ul");
    let melted = document.createElement("ul");

    $('#reclaim .panes').hide();
    $('#reclaim form[name=reclaim-bulk]').css({'overflow':'auto', "max-height":"500px"});

    $('#reclaim .js-error-message').empty();
    $('#reclaim .js-error-message').hide();
    $('#reclaim .js-success-message').empty();
    $('#reclaim .js-success-message').hide();
    $('#gift .js-error-message').empty();
    $('#gift .js-error-message').hide();
    $('#gift .js-success-message').empty();
    $('#gift .js-success-message').hide();


    meltNext();

    function meltNext() {
        var pledge = items[totalCallbacks - 1];
        
        try {
            $.ajax({
                url: '/api/account/reclaimPledge',
                method: 'POST',
                data: {
                    current_password: $('input[name=current_password]', modal.holder).val(),
                    pledge_id: pledge.pledge_id
                },
                headers: { 'X-Rsi-Token': $.cookie('Rsi-Token') },
                error: function(data) {
                    if (--totalCallbacks > 0) {
                        setTimeout(function () { meltNext(); }, 3000);
                    }
                },
                success: function (result) {
                    if (!result.success) {
                        totalError++;
                        //errors += '<li>' + pledge.pledge_name + ' - ' + result.msg + '</li>';
                        let msg = document.createElement('li');
                        if(result.msg.includes("<strong>")) {
                            let errormsg = document.createElement('strong');
                            var subString = result.msg.substring(
                                result.msg.indexOf("<strong>") + 8, 
                                result.msg.indexOf("</strong>")
                            );
                            errormsg.textContent = subString;
                            msg.textContent = pledge.pledge_name + ' - ' + 
                            result.msg.substring(
                                0, 
                                result.msg.indexOf("<strong>")
                            ) + " ";
                            msg.append(errormsg);
                            msg.textContent += result.msg.substring(
                                result.msg.indexOf("</strong>") + 9, 
                                result.msg.length
                            );
                            errors.append(errormsg);
                        } else {
                            msg.textContent = pledge.pledge_name + ' - ' + result.msg;
                        }
                        errors.append(msg);
                        console.log(`Failed to melt ${pledge.pledge_name} (${pledge.pledge_id}) for the following reason: \n%c${result.msg}`, "color:red; font-size:16px");     
                    } else {
                        totalSuccess++;
                        totalMelt += pledge.melt_value;
                        
                        console.log(`Succesfull melted ${pledge.pledge_name}. %c Added ${pledge.melt_value}$ to your ledger!`, "color:green; font-size:16px");
                        let msg = document.createElement('li');
                        msg.textContent = pledge.pledge_name + ' - ' + pledge.melt_value + '$';
                        melted.append(msg);
                        //melted += '<li>' + pledge.pledge_name + ' - ' + pledge.melt_value + '$</li>';
                    }

                    if (--totalCallbacks > 0) {
                        setTimeout(function () { meltNext(); }, 3000);
                    } else {
                        if(totalSuccess > 0) {
                            auto_refresh = document.getElementById('auto_refresh_reclaim').checked;
                            if(auto_refresh || auto_refresh == "true" || auto_refresh == 1 || auto_refresh == "1") {
                                setTimeout(function () {
                                    document.location.reload();
                                }, 3000);
                            } else {
                                setTimeout(function () { 
                                    if (confirm("Refresh page now?") == true) {
                                        setTimeout(function () {
                                            document.location.reload();
                                        }, 3000);
                                    } else {
                                        setTimeout(function () {
                                            if (confirm("Refresh page now? (Don't forget after melting its required for hangar reloading)") == true) {
                                                document.location.reload();
                                            } else {
                                                setTimeout(function () { 
                                                    if (confirm("Refresh page now? (Page will be auto-refreshed in 60 seconds if cancel now)") == true) {
                                                        document.location.reload();
                                                    } else {
                                                        setTimeout(function () {
                                                            document.location.reload();
                                                        }, 60000);
                                                    }
                                                }, 10000);
                                            }
                                        }, 10000);
                                    }
                                }, 5000);
                            }
                        }
                    }       

                    
                    if (totalSuccess > 0) {
                        //$('#reclaim .js-success-message').html('');
                        $('#reclaim .js-success-message').empty();
                        let txt = document.createElement("div");
                        txt.textContent = "Your Store ledger was credited with ";
                        let strong = document.createElement("strong");
                        strong.textContent = totalMelt.toLocaleString('en-US', { minimumFractionDigits: 2 }) + "$";
                        txt.append(strong);
                        txt.append(melted);
                        $('#reclaim .js-success-message').append(txt).fadeIn(300);
                        //$('#reclaim .js-success-message').html("Your Store ledger was credited with <strong>" + totalMelt.toLocaleString('en-US', { minimumFractionDigits: 2 }) + "$</strong>" + '<ul>' + melted + '</ul>').fadeIn(300);
                    } else {
                        $('#reclaim .js-success-message').empty();
                        $('#reclaim .js-success-message').hide();
                    }

                    if (totalError > 0) {
                        //$('#reclaim .js-error-message').html('');
                        $('#reclaim .js-error-message').empty();
                        let txt = document.createElement("div");
                        txt.textContent = 'There were errors completing your request.';
                        txt.append(errors);
                        $('#reclaim .js-error-message').append(txt).fadeIn(300);
                        //$('#reclaim .js-error-message').html('There were errors completing your request. <ul>' + errors + '</ul>').fadeIn(300);
                    } else {
                        $('#reclaim .js-error-message').empty();
                        $('#reclaim .js-error-message').hide();
                    }

                    modal.resizeCurrent();
                }
            });
        } catch (e) {
            if (--totalCallbacks > 0) {
                setTimeout(function () { meltNext(); }, 3000);
            }
        }
    }
}

