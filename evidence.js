// ---------------- SUPABASE CONFIG ----------------

const SUPABASE_URL = 'https://cpnyaknjyctrtcsnxygf.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNwbnlha25qeWN0cnRjc254eWdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxNTE5NjUsImV4cCI6MjA4NDcyNzk2NX0.abYkGzReczt3OF_PLvG71B8i-MJpw5_qKIEhn3jUhsI';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ---------------- URL PARAMS ----------------

let currentPage = 1;
const RECORDS_PER_PAGE = 11;

function getUrlParams() {
    console.log('FULL URL:', window.location.href);
    console.log('HASH:', window.location.hash);
    
    // Parse hash instead of search params
    const hash = window.location.hash.substring(1); // Remove the '#'
    const params = new URLSearchParams(hash);
    
    // Log all params
    for (const [key, value] of params.entries()) {
        console.log(`PARAM ${key}:`, value);
    }
    
    currentPage = parseInt(params.get('page')) || 1;
    
    return {
        category: params.get('category') || '',
        range: params.get('range') || '30',
        page: currentPage
    };
}

// ---------------- LABELS ----------------

function getTimeRangeLabel(range) {
    switch (range) {
        case '30': return 'Last 30 days';
        case '90': return '31–90 days ago';
        case '180': return '91–180 days ago';
        case 'misc': return 'Miscellaneous (No date)';
        default: return 'Custom range';
    }
}

// ---------------- DATE WINDOW ----------------

function getDateWindow(range) {
    // Fixed reference date: January 1, 2026
    const now = new Date('2026-01-01T23:59:59Z');

    if (range === 'misc') return { type: 'null' };

    const days = parseInt(range);
    if (isNaN(days)) return { type: 'all' };

    let from = new Date(now);
    let to = new Date(now);

    if (days === 30) {
        from.setDate(now.getDate() - 30);
        // Keep 'to' as reference date (Jan 1, 2026)
        return { type: 'range', from: from.toISOString(), to: to.toISOString() };
    }

    if (days === 90) {
        from.setDate(now.getDate() - 90);
        to.setDate(now.getDate() - 30);
        return { type: 'range', from: from.toISOString(), to: to.toISOString() };
    }

    if (days === 180) {
        from.setDate(now.getDate() - 180);
        to.setDate(now.getDate() - 90);
        return { type: 'range', from: from.toISOString(), to: to.toISOString() };
    }

    return { type: 'all' };
}

// ---------------- FILTER BADGES ----------------

function renderFilterInfo(category, range) {
    const el = document.getElementById('filter-info');

    let html = '';

    if (category) {
        html += `
            <div class="filter-badge">
                <span>Category:</span>
                <strong>${category}</strong>
            </div>
        `;
    }

    html += `
        <div class="filter-badge">
            <span>Time Range:</span>
            <strong>${getTimeRangeLabel(range)}</strong>
        </div>
    `;

    el.innerHTML = html;
}

// ---------------- LOAD EVIDENCE ----------------

async function loadEvidence() {
    const params = getUrlParams();
    const tableContent = document.getElementById('table-content');
    const recordCount = document.getElementById('record-count');

    console.log('EVIDENCE PAGE PARAMS →', params);

    renderFilterInfo(params.category, params.range);

    try {
        const dateWindow = getDateWindow(params.range);

        console.log('EVIDENCE DATE WINDOW →', dateWindow);

        let query = supabaseClient
            .from('progressive')
            .select('category, pagecontent, metadata_published_date, source_type, metadata_source')
            .not('pagecontent', 'is', null)
            .neq('pagecontent', '');

        // ---- CATEGORY FILTER (MATCH STRATEGIC PAGE) ----
        if (params.category) {
            const baseCategory = params.category.replace(/s$/, '');
            console.log('FILTERING BY CATEGORY:', params.category, '→ PATTERN:', `%${baseCategory}%`);
            query = query.ilike('category', `%${baseCategory}%`);
        }

        // ---- DATE WINDOW FILTER ----
        if (dateWindow.type === 'range') {
            query = query
                .gte('metadata_published_date', dateWindow.from)
                .lte('metadata_published_date', dateWindow.to);
        } else if (dateWindow.type === 'null') {
            query = query.is('metadata_published_date', null);
        }

        const { data, error } = await query
            .order('metadata_published_date', { ascending: false, nullsLast: true });

        if (error) throw error;

        console.log('EVIDENCE FETCH RESULT →', data);
        console.log('TOTAL RECORDS FOUND:', data.length);

        // Paginate data
        const totalRecords = data.length;
        const totalPages = Math.ceil(totalRecords / RECORDS_PER_PAGE);
        const startIndex = (currentPage - 1) * RECORDS_PER_PAGE;
        const endIndex = startIndex + RECORDS_PER_PAGE;
        const paginatedData = data.slice(startIndex, endIndex);

        recordCount.textContent = `${totalRecords} record${totalRecords !== 1 ? 's' : ''} (Page ${currentPage} of ${totalPages})`;

        if (!paginatedData.length) {
            tableContent.innerHTML = `
                <div class="empty-state">
                    No evidence found for selected category and time range.
                </div>
            `;
        } else {
            renderTable(paginatedData, totalPages, params);
        }

    } catch (error) {
        console.error('EVIDENCE LOAD ERROR →', error);
        recordCount.textContent = 'Error';
        tableContent.innerHTML = `
            <div class="error-state">
                Failed to load evidence.
                <br><small>${error.message}</small>
            </div>
        `;
    }
}

// ---------------- TABLE RENDER ----------------

function renderTable(data, totalPages, params) {
    const tableContent = document.getElementById('table-content');

    let html = `
        <table class="evidence-table">
            <thead>
                <tr>
                    <th>Category</th>
                    <th>Content</th>
                    <th>Date</th>
                    <th>Source Type</th>
                    <th>Source</th>
                </tr>
            </thead>
            <tbody>
    `;

    data.forEach(record => {
        const content = escapeHtml(record.pagecontent);
        const source = record.metadata_source || 'N/A';
        const isUrl = source.startsWith('http');
        
        // Extract domain name for display
        let displaySource = source;
        if (isUrl) {
            try {
                const url = new URL(source);
                displaySource = url.hostname.replace('www.', '');
            } catch (e) {
                displaySource = source;
            }
        }

        html += `
            <tr>
                <td class="col-category">${escapeHtml(record.category || 'N/A')}</td>
                <td class="col-content">${content}</td>
                <td class="col-date">${formatDate(record.metadata_published_date)}</td>
                <td class="col-type">${escapeHtml(record.source_type || 'N/A')}</td>
                <td class="col-source">
                    ${isUrl
                        ? `<a href="${escapeHtml(source)}" class="source-link" target="_blank" rel="noopener noreferrer" title="${escapeHtml(source)}">${escapeHtml(displaySource)}</a>`
                        : escapeHtml(source)
                    }
                </td>
            </tr>
        `;
    });

    html += `
            </tbody>
        </table>
    `;

    // Add pagination
    html += renderPagination(totalPages, params);

    tableContent.innerHTML = html;
}

function renderPagination(totalPages, params) {
    if (totalPages <= 1) return '';

    const category = params.category ? `category=${encodeURIComponent(params.category)}&` : '';
    const range = `range=${params.range}`;
    
    let html = '<div class="pagination">';

    // Previous button
    if (currentPage > 1) {
        html += `<a href="#${category}${range}&page=${currentPage - 1}" class="page-btn">← Previous</a>`;
    } else {
        html += `<span class="page-btn disabled">← Previous</span>`;
    }

    // Page numbers
    const maxVisiblePages = 7;
    let startPage = Math.max(1, currentPage - 3);
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    if (startPage > 1) {
        html += `<a href="#${category}${range}&page=1" class="page-btn">1</a>`;
        if (startPage > 2) {
            html += `<span class="page-btn disabled">...</span>`;
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        if (i === currentPage) {
            html += `<span class="page-btn active">${i}</span>`;
        } else {
            html += `<a href="#${category}${range}&page=${i}" class="page-btn">${i}</a>`;
        }
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            html += `<span class="page-btn disabled">...</span>`;
        }
        html += `<a href="#${category}${range}&page=${totalPages}" class="page-btn">${totalPages}</a>`;
    }

    // Next button
    if (currentPage < totalPages) {
        html += `<a href="#${category}${range}&page=${currentPage + 1}" class="page-btn">Next →</a>`;
    } else {
        html += `<span class="page-btn disabled">Next →</span>`;
    }

    html += '</div>';
    return html;
}

// ---------------- HELPERS ----------------

function formatDate(dateString) {
    if (!dateString) return 'No date';
    return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric'
    });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ---------------- INIT ----------------

function initDarkMode() {
    // Check for saved dark mode preference from main page
    if (localStorage.getItem('darkMode') === 'enabled') {
        document.body.classList.add('dark-mode');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initDarkMode();
    loadEvidence();
});

// Reload when hash changes (pagination)
window.addEventListener('hashchange', loadEvidence);
