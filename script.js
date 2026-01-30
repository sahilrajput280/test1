const SUPABASE_URL = 'https://cpnyaknjyctrtcsnxygf.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNwbnlha25qeWN0cnRjc254eWdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxNTE5NjUsImV4cCI6MjA4NDcyNzk2NX0.abYkGzReczt3OF_PLvG71B8i-MJpw5_qKIEhn3jUhsI';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentFilters = {
    categories: ['Technology', 'Partnerships', 'Products', 'Miscellaneous'],
    timeRange: '30', // 30 | 90 | 180 | misc
    sources: [] // will be populated dynamically
};

let availableSources = []; // stores all unique source types from database

// ---------------- INIT ----------------

document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    setupHeaderActions();
    loadSourceStats();
    loadAvailableSources();
    loadSignals();
});

// ---------------- EVENTS ----------------

function setupEventListeners() {
    const categoryCheckboxes = document.querySelectorAll('input[name="signal-category"]');
    categoryCheckboxes.forEach(cb => cb.addEventListener('change', handleFilterChange));

    const timeRangeRadios = document.querySelectorAll('input[name="time-range"]');
    timeRangeRadios.forEach(r => r.addEventListener('change', handleFilterChange));
}

// Load available sources and populate checkboxes
async function loadAvailableSources() {
    try {
        // Fetch distinct source_type values
        const { data, error } = await supabaseClient
            .from('progressive')
            .select('source_type')
            .not('source_type', 'is', null)
            .neq('source_type', '');

        if (error) throw error;

        // Get unique sources
        const uniqueSources = [...new Set(data.map(item => item.source_type))].sort();
        availableSources = uniqueSources;

        console.log('AVAILABLE SOURCES →', uniqueSources);

        // Populate checkboxes and set all as checked by default
        const sourcesGroup = document.getElementById('sources-group');
        let sourcesHtml = '';

        uniqueSources.forEach((source, index) => {
            const sourceId = `source-${index}`;
            sourcesHtml += `
                <div class="checkbox-item">
                    <input type="checkbox" id="${sourceId}" name="source-filter" value="${source}" checked>
                    <label for="${sourceId}">${source}</label>
                </div>
            `;
        });

        sourcesGroup.innerHTML = sourcesHtml;

        // Set all sources as selected by default
        currentFilters.sources = uniqueSources;

        // Add event listeners to newly created checkboxes
        const sourceCheckboxes = document.querySelectorAll('input[name="source-filter"]');
        sourceCheckboxes.forEach(cb => cb.addEventListener('change', handleFilterChange));

    } catch (error) {
        console.error('Error loading sources:', error);
    }
}

function setupHeaderActions() {
    // Dark mode toggle
    const darkModeBtn = document.getElementById('dark-mode-btn');
    darkModeBtn.addEventListener('click', toggleDarkMode);

    // Search button
    const searchBtn = document.getElementById('search-btn');
    searchBtn.addEventListener('click', openSearchModal);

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
    
    // Reinitialize chatbot with new theme
    if (typeof window.initializeChatbot === 'function') {
        window.initializeChatbot();
    }
}

function handleFilterChange() {
    const selectedCategories = [];
    document.querySelectorAll('input[name="signal-category"]:checked')
        .forEach(cb => selectedCategories.push(cb.value));

    const selectedTimeRange =
        document.querySelector('input[name="time-range"]:checked')?.value || '30';

    const selectedSources = [];
    document.querySelectorAll('input[name="source-filter"]:checked')
        .forEach(cb => selectedSources.push(cb.value));

    currentFilters.categories = selectedCategories;
    currentFilters.timeRange = selectedTimeRange;
    currentFilters.sources = selectedSources;

    console.log('ACTIVE FILTERS →', currentFilters);

    loadSignals();
}

// ---------------- DATE WINDOW ----------------

function getDateWindow(range) {
    // Fixed reference date: January 1, 2026
    const now = new Date('2026-01-01T23:59:59Z');

    if (range === 'misc') {
        return { type: 'null' };
    }

    const days = parseInt(range);
    if (isNaN(days)) return { type: 'all' };

    let from = new Date(now);
    let to = new Date(now);

    if (days === 30) {
        from.setDate(now.getDate() - 30);
        // Keep 'to' as reference date (Jan 1, 2026)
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
        to: to.toISOString()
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

            // Apply source filter if sources are selected
            if (currentFilters.sources.length > 0) {
                query = query.in('source_type', currentFilters.sources);
            }

            if (dateWindow.type === 'range') {
                query = query
                    .gte('metadata_published_date', dateWindow.from)
                    .lte('metadata_published_date', dateWindow.to);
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
            const contentText = signal.pagecontent || '';

            html += `
                <div class="signal-item">
                    • <strong>${date}</strong> – ${contentText}
                </div>
            `;
        });

        // Add View All link for this category
        const viewAllUrl = `evidence.html#category=${encodeURIComponent(category)}&range=${currentFilters.timeRange}`;
        html += `
            <div class="view-all-container">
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

// ---------------- SEARCH FUNCTIONALITY ----------------

let currentSearchResults = [];
let currentSearchPage = 1;
const SEARCH_RESULTS_PER_PAGE = 10;

function openSearchModal() {
    const modal = document.getElementById('search-modal');
    const searchInput = document.getElementById('search-input');
    modal.classList.remove('hidden');
    searchInput.focus();
    
    // Reset search
    searchInput.value = '';
    document.getElementById('search-results-container').innerHTML = '<div class="search-placeholder">Enter a search term to find content</div>';
}

function closeSearchModal() {
    const modal = document.getElementById('search-modal');
    modal.classList.add('hidden');
}

function setupSearchListeners() {
    const closeBtn = document.getElementById('search-close-btn');
    const submitBtn = document.getElementById('search-submit-btn');
    const searchInput = document.getElementById('search-input');
    const modal = document.getElementById('search-modal');
    
    closeBtn.addEventListener('click', closeSearchModal);
    
    // Close on backdrop click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeSearchModal();
        }
    });
    
    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
            closeSearchModal();
        }
    });
    
    // Submit on button click
    submitBtn.addEventListener('click', performSearch);
    
    // Submit on Enter key
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            performSearch();
        }
    });
}

async function performSearch() {
    const searchInput = document.getElementById('search-input');
    const query = searchInput.value.trim();
    const resultsContainer = document.getElementById('search-results-container');
    const submitBtn = document.getElementById('search-submit-btn');
    
    if (!query) {
        resultsContainer.innerHTML = '<div class="search-placeholder">Please enter a search term</div>';
        return;
    }
    
    // Show loading state
    submitBtn.disabled = true;
    resultsContainer.innerHTML = `
        <div class="loading-state">
            <div class="spinner"></div>
            <div class="loading-text">Searching...</div>
        </div>
    `;
    
    try {
        // Search in pagecontent using Supabase's text search
        const { data, error } = await supabaseClient
            .from('progressive')
            .select('id, category, pagecontent, metadata_published_date, source_type, metadata_source')
            .ilike('pagecontent', `%${query}%`)
            .not('pagecontent', 'is', null)
            .neq('pagecontent', '')
            .order('metadata_published_date', { ascending: false, nullsLast: true })
            .limit(100); // Limit to 100 results for performance
        
        if (error) throw error;
        
        currentSearchResults = data || [];
        currentSearchPage = 1;
        
        renderSearchResults(query);
        
    } catch (error) {
        console.error('SEARCH ERROR →', error);
        resultsContainer.innerHTML = `
            <div class="error-state">
                Search failed. Please try again.
                <br><small>${error.message}</small>
            </div>
        `;
    } finally {
        submitBtn.disabled = false;
    }
}

function renderSearchResults(query) {
    const resultsContainer = document.getElementById('search-results-container');
    
    if (currentSearchResults.length === 0) {
        resultsContainer.innerHTML = `
            <div class="search-no-results">
                <div class="search-no-results-icon">🔍</div>
                <div class="search-no-results-text">No results found for "${escapeHtmlSearch(query)}"</div>
            </div>
        `;
        return;
    }
    
    const totalPages = Math.ceil(currentSearchResults.length / SEARCH_RESULTS_PER_PAGE);
    const startIndex = (currentSearchPage - 1) * SEARCH_RESULTS_PER_PAGE;
    const endIndex = startIndex + SEARCH_RESULTS_PER_PAGE;
    const pageResults = currentSearchResults.slice(startIndex, endIndex);
    
    let html = `
        <div class="search-stats">
            Found ${currentSearchResults.length} result${currentSearchResults.length !== 1 ? 's' : ''} for "<strong>${escapeHtmlSearch(query)}</strong>"
            ${totalPages > 1 ? ` (Page ${currentSearchPage} of ${totalPages})` : ''}
        </div>
    `;
    
    pageResults.forEach(result => {
        const content = highlightSearchTerm(result.pagecontent, query, 200);
        const date = formatDate(result.metadata_published_date);
        const source = result.metadata_source || 'N/A';
        const isUrl = source.startsWith('http');
        
        let displaySource = source;
        if (isUrl) {
            try {
                const url = new URL(source);
                displaySource = url.hostname.replace('www.', '');
            } catch (e) {
                displaySource = source;
            }
        }
        
        const resultIndex = currentSearchResults.indexOf(result);
        
        html += `
            <div class="search-result-item" onclick="openSearchResultDetail(${resultIndex})" style="cursor: pointer;">
                <div class="search-result-header">
                    <div class="search-result-category">${escapeHtmlSearch(result.category || 'Uncategorized')}</div>
                    <div class="search-result-date">${date}</div>
                </div>
                <div class="search-result-content">${content}</div>
                <div class="search-result-meta">
                    <div class="search-result-type">
                        <span>Type:</span> ${escapeHtmlSearch(result.source_type || 'N/A')}
                    </div>
                    <div class="search-result-source">
                        <span>Source:</span>
                        ${isUrl
                            ? `<a href="${escapeHtmlSearch(source)}" target="_blank" rel="noopener noreferrer" title="${escapeHtmlSearch(source)}" onclick="event.stopPropagation();">${escapeHtmlSearch(displaySource)}</a>`
                            : escapeHtmlSearch(displaySource)
                        }
                    </div>
                </div>
            </div>
        `;
    });
    
    // Add pagination if needed
    if (totalPages > 1) {
        html += renderSearchPagination(totalPages, query);
    }
    
    resultsContainer.innerHTML = html;
}

function renderSearchPagination(totalPages, query) {
    let html = '<div class="pagination">';
    
    // Previous button
    if (currentSearchPage > 1) {
        html += `<button class="page-btn" onclick="navigateSearchPage(${currentSearchPage - 1}, '${escapeForJs(query)}')">← Previous</button>`;
    } else {
        html += `<span class="page-btn disabled">← Previous</span>`;
    }
    
    // Page numbers
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentSearchPage - 2);
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    if (startPage > 1) {
        html += `<button class="page-btn" onclick="navigateSearchPage(1, '${escapeForJs(query)}')">1</button>`;
        if (startPage > 2) {
            html += `<span class="page-btn disabled">...</span>`;
        }
    }
    
    for (let i = startPage; i <= endPage; i++) {
        if (i === currentSearchPage) {
            html += `<span class="page-btn active">${i}</span>`;
        } else {
            html += `<button class="page-btn" onclick="navigateSearchPage(${i}, '${escapeForJs(query)}')">${i}</button>`;
        }
    }
    
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            html += `<span class="page-btn disabled">...</span>`;
        }
        html += `<button class="page-btn" onclick="navigateSearchPage(${totalPages}, '${escapeForJs(query)}')">${totalPages}</button>`;
    }
    
    // Next button
    if (currentSearchPage < totalPages) {
        html += `<button class="page-btn" onclick="navigateSearchPage(${currentSearchPage + 1}, '${escapeForJs(query)}')">Next →</button>`;
    } else {
        html += `<span class="page-btn disabled">Next →</span>`;
    }
    
    html += '</div>';
    return html;
}

function navigateSearchPage(page, query) {
    currentSearchPage = page;
    renderSearchResults(query);
    document.getElementById('search-results-container').scrollTop = 0;
}

function highlightSearchTerm(text, searchTerm, contextLength = 200) {
    if (!text) return '';
    
    const lowerText = text.toLowerCase();
    const lowerTerm = searchTerm.toLowerCase();
    const index = lowerText.indexOf(lowerTerm);
    
    if (index === -1) {
        // Term not found, show beginning
        return escapeHtmlSearch(truncateText(text, contextLength));
    }
    
    // Calculate excerpt around the match
    const start = Math.max(0, index - Math.floor(contextLength / 2));
    const end = Math.min(text.length, start + contextLength);
    let excerpt = text.slice(start, end);
    
    if (start > 0) excerpt = '...' + excerpt;
    if (end < text.length) excerpt = excerpt + '...';
    
    // Highlight the search term (case-insensitive)
    const regex = new RegExp(`(${escapeRegex(searchTerm)})`, 'gi');
    excerpt = escapeHtmlSearch(excerpt).replace(regex, '<mark>$1</mark>');
    
    return excerpt;
}

function escapeHtmlSearch(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeForJs(str) {
    return str.replace(/'/g, "\\'").replace(/"/g, '\\"');
}

// ---------------- SEARCH RESULT DETAIL MODAL ----------------

function openSearchResultDetail(index) {
    const result = currentSearchResults[index];
    if (!result) return;
    
    const modal = document.getElementById('search-detail-modal');
    const detailContent = document.getElementById('search-detail-content');
    const detailCategory = document.getElementById('search-detail-category');
    const detailDate = document.getElementById('search-detail-date');
    const detailType = document.getElementById('search-detail-type');
    const detailSource = document.getElementById('search-detail-source');
    
    const date = formatDate(result.metadata_published_date);
    const source = result.metadata_source || 'N/A';
    const isUrl = source.startsWith('http');
    
    let displaySource = source;
    if (isUrl) {
        try {
            const url = new URL(source);
            displaySource = url.hostname.replace('www.', '');
        } catch (e) {
            displaySource = source;
        }
    }
    
    detailCategory.textContent = result.category || 'Uncategorized';
    detailDate.textContent = date;
    detailType.textContent = result.source_type || 'N/A';
    
    if (isUrl) {
        detailSource.innerHTML = `<a href="${escapeHtmlSearch(source)}" target="_blank" rel="noopener noreferrer" style="color: #1976d2; text-decoration: none;">${escapeHtmlSearch(displaySource)}</a>`;
    } else {
        detailSource.textContent = displaySource;
    }
    
    detailContent.textContent = result.pagecontent || 'No content available';
    
    modal.classList.remove('hidden');
}

function closeSearchDetailModal() {
    const modal = document.getElementById('search-detail-modal');
    modal.classList.add('hidden');
}

function setupSearchDetailListeners() {
    const closeBtn = document.getElementById('search-detail-close-btn');
    const modal = document.getElementById('search-detail-modal');
    
    closeBtn.addEventListener('click', closeSearchDetailModal);
    
    // Close on backdrop click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeSearchDetailModal();
        }
    });
    
    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
            closeSearchDetailModal();
        }
    });
}

// Initialize search listeners
document.addEventListener('DOMContentLoaded', () => {
    setupSearchListeners();
    setupSearchDetailListeners();
});
