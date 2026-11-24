var HangarXPLOR = HangarXPLOR || {};

// Select rendered pledge rows using the same flags and highlights as a normal row click.
(function () {
    let toolbar;
    let stopWatching = () => {};

    const dateFilter = 'BulkXPLORCreatedDate';
    const dateMonths = 'january february march april may june july august september october november december'.split(' ');
    const pledgeDates = new WeakMap();
    let fromDate = '';
    let toDate = '';
    let dateFilterHook;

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
        if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) date = '';
        pledgeDates.set(pledge, date);
        return date;
    }

    function connectDateFilter() {
        if (HangarXPLOR.Filter === dateFilterHook) return;
        const original = HangarXPLOR.Filter;
        dateFilterHook = function (pledges, filter) {
            if (filter !== dateFilter) return original.apply(this, arguments);
            if (!fromDate && !toDate) return pledges;
            return pledges.filter(pledge => {
                const date = calendarDay(pledge);
                return date && (!fromDate || date >= fromDate) && (!toDate || date <= toDate);
            });
        };
        HangarXPLOR.Filter = dateFilterHook;
    }

    function mountDates(toolbar, status, button, render, signal) {
        connectDateFilter();
        const toggle = button('Date range', 'bulkxplor-date__toggle');
        toggle.title = 'Filter by the pledge’s Created date';
        const panel = document.createElement('div');
        panel.className = 'bulkxplor-date__panel';
        panel.id = 'bulkxplor-date-panel';
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-controls', panel.id);

        const filter = document.createElement('input');
        filter.type = 'hidden';
        filter.className = 'js-custom-filter';
        filter.value = dateFilter;

        const message = document.createElement('p');
        message.id = 'bulkxplor-date-message';
        message.className = 'bulkxplor-date__message';
        message.setAttribute('role', 'status');
        message.hidden = true;

        function field(label, value) {
            const wrapper = document.createElement('label');
            wrapper.className = 'bulkxplor-date__field';
            const input = document.createElement('input');
            input.type = 'date';
            input.value = value;
            wrapper.append(label, input);
            panel.append(wrapper);
            return input;
        }

        const from = field('Start date', fromDate);
        const to = field('End date', toDate);
        const apply = button('Apply dates', 'bulkxplor-selection__button--primary');
        const clear = button('Clear dates');
        const actions = document.createElement('div');
        actions.className = 'bulkxplor-date__actions';
        actions.append(apply, clear);
        panel.append(actions, message);
        status.before(toggle);
        toolbar.append(filter, panel);

        const formatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
        function format(date) {
            return formatter.format(new Date(date + 'T00:00:00Z'));
        }

        function updateToggle() {
            const summary = fromDate && toDate ? (fromDate === toDate ? format(fromDate) :
                format(fromDate) + ' – ' + format(toDate)) :
                fromDate ? 'From ' + format(fromDate) : toDate ? 'Through ' + format(toDate) : '';
            toggle.textContent = summary || 'Date range';
            toggle.setAttribute('aria-label', summary ? 'Date range: ' + summary : 'Date range');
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

        function applyDates() {
            const invalid = [from, to].find(input => !input.validity.valid || input.value.length > 10);
            if (invalid) {
                setError('Enter a valid date.', invalid);
                return;
            }
            if (from.value && to.value && from.value > to.value) {
                setError('End date must be on or after the start date.', to);
                return;
            }
            setError('');
            fromDate = from.value;
            toDate = to.value;
            updateToggle();
            connectDateFilter();
            HangarXPLOR._pageNo = 1;
            render();
        }

        toggle.addEventListener('click', () => {
            panel.hidden = !panel.hidden;
            toggle.setAttribute('aria-expanded', String(!panel.hidden));
        }, { signal });
        apply.addEventListener('click', applyDates, { signal });
        clear.addEventListener('click', () => {
            from.value = '';
            to.value = '';
            applyDates();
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
            applyDates();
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
        stopWatching = () => {
            listeners.abort();
            observer.disconnect();
        };

        toolbar = document.createElement('div');
        toolbar.className = 'bulkxplor-selection';
        const select = button('Select all shown', 'bulkxplor-selection__button--primary');
        const clear = button('Clear selection');
        const status = document.createElement('span');
        status.className = 'bulkxplor-selection__status';
        status.setAttribute('role', 'status');
        toolbar.append(select, clear, status);
        search.after(toolbar);

        mountDates(toolbar, status, button, render, listeners.signal);
        HangarXPLOR.MountBulkLayout?.({
            list, status, shownPledges, loading, signal: listeners.signal,
            selectPledges(pledges, mode) {
                if (mode === 'replace') {
                    replaceSelection(pledges);
                    return;
                }
                for (const pledge of pledges) {
                    updateSelection(pledge, mode === 'add' || !pledge.filters.is_selected);
                }
                refreshSelection();
            }
        });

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

        function updateControls() {
            const shown = new Set(shownPledges());
            const selected = HangarXPLOR._inventory.filter(pledge => pledge.filters?.is_selected);
            const offPage = selected.filter(pledge => !shown.has(pledge)).length;
            const failed = bulkPanel.querySelector('#loadingstatus .amount')?.textContent === 'Error';
            let message = shown.size + ' shown, ' + selected.length + ' selected';
            if (offPage) message += ', ' + offPage + ' outside these results';
            if (loading()) message += failed ? ' · Hangar load failed. Refresh to retry.' : ' · Loading hangar…';
            if (status.textContent !== message) status.textContent = message;
            select.disabled = loading() || shown.size === 0;
            clear.disabled = selected.length === 0;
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
