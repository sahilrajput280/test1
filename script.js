const SUPABASE_URL = 'https://cpnyaknjyctrtcsnxygf.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNwbnlha25qeWN0cnRjc254eWdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxNTE5NjUsImV4cCI6MjA4NDcyNzk2NX0.abYkGzReczt3OF_PLvG71B8i-MJpw5_qKIEhn3jUhsI';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentFilters = {
    categories: ['Technology', 'Partnerships', 'Products', 'Miscellaneous'],
    timeRange: '30' // 30 | 90 | 180 | misc
};

// ---------------- INIT ----------------

document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    setupHeaderActions();
    loadSourceStats();
    loadSignals();
});

// ---------------- EVENTS ----------------

function setupEventListeners() {
    const categoryCheckboxes = document.querySelectorAll('input[name="signal-category"]');
    categoryCheckboxes.forEach(cb => cb.addEventListener('change', handleFilterChange));

    const timeRangeRadios = document.querySelectorAll('input[name="time-range"]');
    timeRangeRadios.forEach(r => r.addEventListener('change', handleFilterChange));
}

function setupHeaderActions() {
    // Dark mode toggle
    const darkModeBtn = document.getElementById('dark-mode-btn');
    darkModeBtn.addEventListener('click', toggleDarkMode);

    // Search button
    const searchBtn = document.getElementById('search-btn');
    searchBtn.addEventListener('click', () => {
        alert('Search functionality coming soon!');
    });

    // Menu button
    const menuBtn = document.getElementById('menu-btn');
    menuBtn.addEventListener('click', () => {
        alert('Menu options coming soon!');
    });

    // Check for saved dark mode preference
    if (localStorage.getItem('darkMode') === 'enabled') {
        document.body.classList.add('dark-mode');
    }
}

function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    
    if (document.body.classList.contains('dark-mode')) {
        localStorage.setItem('darkMode', 'enabled');
    } else {
        localStorage.setItem('darkMode', 'disabled');
    }
}

function handleFilterChange() {
    const selectedCategories = [];
    document.querySelectorAll('input[name="signal-category"]:checked')
        .forEach(cb => selectedCategories.push(cb.value));

    const selectedTimeRange =
        document.querySelector('input[name="time-range"]:checked')?.value || '30';

    currentFilters.categories = selectedCategories;
    currentFilters.timeRange = selectedTimeRange;

    console.log('ACTIVE FILTERS →', currentFilters);

    loadSignals();
}

// ---------------- DATE WINDOW ----------------

function getDateWindow(range) {
    const now = new Date();

    if (range === 'misc') {
        return { type: 'null' };
    }

    const days = parseInt(range);
    if (isNaN(days)) return { type: 'all' };

    let from = new Date(now);
    let to = new Date(now);

    if (days === 30) {
        from.setDate(now.getDate() - 30);
    } else if (days === 90) {
        from.setDate(now.getDate() - 90);
        to.setDate(now.getDate() - 30);
    } else if (days === 180) {
        from.setDate(now.getDate() - 180);
        to.setDate(now.getDate() - 90);
    }

    return {
        type: 'range',
        from: from.toISOString(),
        to: days === 30 ? null : to.toISOString()
    };
}

// ---------------- LOAD DATA ----------------

async function loadSourceStats() {
    try {
        // Fetch all records by setting a high limit to ensure we get all 2800+ records
        let allData = [];
        let page = 0;
        const pageSize = 1000;
        let hasMore = true;

        // Paginate through all records
        while (hasMore) {
            const { data, error } = await supabaseClient
                .from('progressive')
                .select('source_type')
                .range(page * pageSize, (page + 1) * pageSize - 1);

            if (error) throw error;

            if (data && data.length > 0) {
                allData = allData.concat(data);
                page++;
                hasMore = data.length === pageSize; // Continue if we got a full page
            } else {
                hasMore = false;
            }
        }

        console.log('Total records fetched for stats:', allData.length);

        // Count records by source type
        const sourceCounts = {};
        allData.forEach(record => {
            const source = record.source_type || 'Unknown';
            sourceCounts[source] = (sourceCounts[source] || 0) + 1;
        });

        // Render stats
        const statsElement = document.getElementById('source-stats');
        let html = '';
        for (const [source, count] of Object.entries(sourceCounts)) {
            html += `
                <div class="stat-item">
                    <span>${source}:</span>
                    <span class="stat-count">${count}</span>
                </div>
            `;
        }
        statsElement.innerHTML = html;

    } catch (error) {
        console.error('Error loading source stats:', error);
        document.getElementById('source-stats').innerHTML = '<span class="loading-text">Error loading stats</span>';
    }
}

async function loadSignals() {
    const contentElement = document.getElementById('strategic-content');

    contentElement.innerHTML = `
        <div class="loading-state">
            <div class="spinner"></div>
            <div class="loading-text">Fetching signals...</div>
        </div>
    `;

    try {
        const dateWindow = getDateWindow(currentFilters.timeRange);
        const categoryResults = [];

        console.log('DATE WINDOW →', dateWindow);

        for (const category of currentFilters.categories) {

            let query = supabaseClient
                .from('progressive')
                .select('id, category, pagecontent, metadata_published_date, source_type, metadata_source')
                .ilike('category', `%${category.replace(/s$/, '')}%`)
                .not('pagecontent', 'is', null)
                .neq('pagecontent', '');

            if (dateWindow.type === 'range') {
                query = query.gte('metadata_published_date', dateWindow.from);
                if (dateWindow.to) {
                    query = query.lt('metadata_published_date', dateWindow.to);
                }
            } else if (dateWindow.type === 'null') {
                query = query.is('metadata_published_date', null);
            }

            const { data, error } = await query
                .order('metadata_published_date', { ascending: false, nullsLast: true })
                .limit(3);

            if (error) throw error;

            console.log(`RAW DATA [${category}] →`, data);

            categoryResults.push({
                category,
                signals: data || []
            });
        }

        console.log('FINAL GROUPED RESULTS →', categoryResults);

        const totalCount = categoryResults.reduce((sum, r) => sum + r.signals.length, 0);

        if (totalCount === 0) {
            contentElement.innerHTML = `
                <div class="no-signals">
                    No signals found for the selected filters.
                </div>
            `;
        } else {
            renderSignalsByCategory(categoryResults);
        }

    } catch (error) {
        console.error('LOAD ERROR →', error);
        contentElement.innerHTML = `
            <div class="error-state">
                Failed to load signals.
                <br><small>${error.message}</small>
            </div>
        `;
    }
}

// ---------------- RENDER ----------------

async function renderSignalsByCategory(categoryResults) {
    const contentElement = document.getElementById('strategic-content');
    let html = '';

    // Query total records per category for page count
    for (const { category, signals } of categoryResults) {
        if (!signals.length) continue;

        console.log('RENDERING CATEGORY:', category, 'with', signals.length, 'signals');

        // Query total count for this category
        let countQuery = supabaseClient
            .from('progressive')
            .select('id', { count: 'exact', head: true })
            .ilike('category', `%${category.replace(/s$/, '')}%`)
            .not('pagecontent', 'is', null)
            .neq('pagecontent', '');

        const dateWindow = getDateWindow(currentFilters.timeRange);
        if (dateWindow.type === 'range') {
            countQuery = countQuery.gte('metadata_published_date', dateWindow.from);
            if (dateWindow.to) {
                countQuery = countQuery.lt('metadata_published_date', dateWindow.to);
            }
        } else if (dateWindow.type === 'null') {
            countQuery = countQuery.is('metadata_published_date', null);
        }

        const { count } = await countQuery;
        const totalPages = Math.ceil((count || 0) / 11);

        // Create individual container for each category
        html += `
            <div class="content-container">
                <div class="container-title">
                    <div class="blue-dot"></div>
                    ${category}
                </div>
        `;

        signals.forEach(signal => {
            const date = formatDate(signal.metadata_published_date);
            const contentText = truncateText(signal.pagecontent, 220);

            html += `
                <div class="signal-item">
                    • <strong>${date}</strong> – ${contentText}
                </div>
            `;
        });

        // Add View All link with page count for this category
        const viewAllUrl = `evidence.html#category=${encodeURIComponent(category)}&range=${currentFilters.timeRange}`;
        html += `
            <div class="view-all-container">
                <span class="page-count-hint">${totalPages} page${totalPages !== 1 ? 's' : ''} available</span>
                <a href="${viewAllUrl}" class="view-all-btn">
                    View All
                    <span>→</span>
                </a>
            </div>
        `;

        html += `</div>`;
    }

    if (!html) {
        html = `
            <div class="content-container">
                <div class="no-signals">
                    No signals found for the selected categories and time bucket.
                </div>
            </div>
        `;
    }

    contentElement.innerHTML = html;
}

// ---------------- HELPERS ----------------

function formatDate(dateString) {
    if (!dateString) return 'No date';

    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function truncateText(text, maxLength) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength).trim() + '…';
}
