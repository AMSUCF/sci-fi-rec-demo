// Global state
let mediaData = [];
let filteredData = [];
let activeThemes = new Set();
let userRatings = {};
let viewedItems = new Set();

// Load data from localStorage
function loadFromStorage() {
    const savedRatings = localStorage.getItem('aiMediaRatings');
    const savedViewed = localStorage.getItem('aiMediaViewed');

    if (savedRatings) {
        userRatings = JSON.parse(savedRatings);
    }

    if (savedViewed) {
        viewedItems = new Set(JSON.parse(savedViewed));
    }
}

// Save data to localStorage
function saveRatings() {
    localStorage.setItem('aiMediaRatings', JSON.stringify(userRatings));
}

function saveViewed() {
    localStorage.setItem('aiMediaViewed', JSON.stringify([...viewedItems]));
}

// Load JSON data
async function loadMediaData() {
    try {
        const response = await fetch('ai_media_catalog.json');
        const data = await response.json();
        mediaData = data.catalog;
        filteredData = [...mediaData];

        loadFromStorage();
        initializeThemeFilters();
        renderCatalog();
        updateStats();
    } catch (error) {
        console.error('Error loading media data:', error);
        document.getElementById('catalogGrid').innerHTML =
            '<div class="no-results">Error loading catalog. Please make sure ai_media_catalog.json is available.</div>';
    }
}

// Get all unique themes
function getAllThemes() {
    const themes = new Set();
    mediaData.forEach(item => {
        item.themes.forEach(theme => themes.add(theme));
    });
    return Array.from(themes).sort();
}

// Initialize theme filter buttons
function initializeThemeFilters() {
    const themes = getAllThemes();
    const container = document.getElementById('themeFilters');

    container.innerHTML = themes.map(theme =>
        `<span class="theme-tag" data-theme="${theme}">
            ${theme.replace(/_/g, ' ')}
        </span>`
    ).join('');

    // Add click listeners
    container.querySelectorAll('.theme-tag').forEach(tag => {
        tag.addEventListener('click', () => toggleThemeFilter(tag.dataset.theme, tag));
    });
}

// Toggle theme filter
function toggleThemeFilter(theme, element) {
    if (activeThemes.has(theme)) {
        activeThemes.delete(theme);
        element.classList.remove('active');
    } else {
        activeThemes.add(theme);
        element.classList.add('active');
    }
    applyFilters();
}

// Clear all filters
document.getElementById('clearFilters')?.addEventListener('click', () => {
    activeThemes.clear();
    document.querySelectorAll('.theme-tag').forEach(tag => {
        tag.classList.remove('active');
    });
    document.getElementById('showViewedOnly').checked = false;
    document.getElementById('showUnviewedOnly').checked = false;
    document.getElementById('showRatedOnly').checked = false;
    applyFilters();
});

// Apply filters
function applyFilters() {
    const showViewedOnly = document.getElementById('showViewedOnly').checked;
    const showUnviewedOnly = document.getElementById('showUnviewedOnly').checked;
    const showRatedOnly = document.getElementById('showRatedOnly').checked;

    filteredData = mediaData.filter(item => {
        const itemId = getItemId(item);

        // Theme filter
        if (activeThemes.size > 0) {
            const hasMatchingTheme = item.themes.some(theme => activeThemes.has(theme));
            if (!hasMatchingTheme) return false;
        }

        // Viewed filter
        if (showViewedOnly && !viewedItems.has(itemId)) return false;
        if (showUnviewedOnly && viewedItems.has(itemId)) return false;

        // Rating filter
        if (showRatedOnly && !userRatings[itemId]) return false;

        return true;
    });

    sortCatalog();
    renderCatalog();
    updateStats();
}

// Sort catalog
function sortCatalog() {
    const sortBy = document.getElementById('sortSelect').value;

    filteredData.sort((a, b) => {
        switch (sortBy) {
            case 'title-asc':
                return a.title.localeCompare(b.title);
            case 'title-desc':
                return b.title.localeCompare(a.title);
            case 'year-asc':
                return a.year - b.year;
            case 'year-desc':
                return b.year - a.year;
            case 'rating-desc':
                const ratingA = userRatings[getItemId(a)] || 0;
                const ratingB = userRatings[getItemId(b)] || 0;
                return ratingB - ratingA;
            case 'rating-asc':
                const ratingA2 = userRatings[getItemId(a)] || 0;
                const ratingB2 = userRatings[getItemId(b)] || 0;
                return ratingA2 - ratingB2;
            case 'type':
                return a.type.localeCompare(b.type);
            default:
                return 0;
        }
    });
}

// Get unique item ID
function getItemId(item) {
    return `${item.title.toLowerCase().replace(/[^a-z0-9]/g, '')}_${item.year}`;
}

// Render catalog
function renderCatalog() {
    const grid = document.getElementById('catalogGrid');

    if (filteredData.length === 0) {
        grid.innerHTML = '<div class="no-results">No items match your filters. Try adjusting your selection.</div>';
        return;
    }

    grid.innerHTML = filteredData.map(item => createMediaCard(item)).join('');

    // Add event listeners
    addEventListeners();
}

// Create media card HTML
function createMediaCard(item) {
    const itemId = getItemId(item);
    const isViewed = viewedItems.has(itemId);
    const rating = userRatings[itemId] || 0;

    return `
        <div class="media-card ${isViewed ? 'viewed' : ''} ${item.type === 'movie' ? 'movie' : 'tv'}">
            <div class="media-header">
                <div class="media-title">${item.title}</div>
                <div class="media-meta">
                    <span class="type-badge ${item.type === 'movie' ? 'movie' : 'tv'}">
                        ${item.type === 'movie' ? 'Movie' : 'TV Show'}
                    </span>
                    <span class="year">${item.year}</span>
                </div>
            </div>

            <div class="themes">
                ${item.themes.map(theme =>
                    `<span class="theme-badge">${theme.replace(/_/g, ' ')}</span>`
                ).join('')}
            </div>

            <div class="media-actions">
                <div class="viewed-checkbox">
                    <input type="checkbox"
                           id="viewed_${itemId}"
                           ${isViewed ? 'checked' : ''}
                           data-item-id="${itemId}">
                    <label for="viewed_${itemId}">Viewed</label>
                </div>

                <div class="rating" data-item-id="${itemId}">
                    ${[1, 2, 3, 4, 5].map(star =>
                        `<span class="star ${star <= rating ? 'filled' : ''}" data-rating="${star}">★</span>`
                    ).join('')}
                </div>
            </div>
        </div>
    `;
}

// Add event listeners to cards
function addEventListeners() {
    // Viewed checkboxes
    document.querySelectorAll('.viewed-checkbox input').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
            const itemId = e.target.dataset.itemId;
            if (e.target.checked) {
                viewedItems.add(itemId);
                e.target.closest('.media-card').classList.add('viewed');
            } else {
                viewedItems.delete(itemId);
                e.target.closest('.media-card').classList.remove('viewed');
            }
            saveViewed();
            updateStats();
        });
    });

    // Rating stars
    document.querySelectorAll('.rating').forEach(ratingContainer => {
        const itemId = ratingContainer.dataset.itemId;
        const stars = ratingContainer.querySelectorAll('.star');

        stars.forEach(star => {
            star.addEventListener('click', () => {
                const rating = parseInt(star.dataset.rating);
                userRatings[itemId] = rating;

                // Update star display
                stars.forEach((s, index) => {
                    if (index < rating) {
                        s.classList.add('filled');
                    } else {
                        s.classList.remove('filled');
                    }
                });

                saveRatings();
                updateStats();
            });

            // Hover effect
            star.addEventListener('mouseenter', () => {
                const rating = parseInt(star.dataset.rating);
                stars.forEach((s, index) => {
                    if (index < rating) {
                        s.style.color = '#f39c12';
                    } else {
                        s.style.color = '';
                    }
                });
            });
        });

        // Reset on mouse leave
        ratingContainer.addEventListener('mouseleave', () => {
            const currentRating = userRatings[itemId] || 0;
            stars.forEach((s, index) => {
                s.style.color = '';
                if (index < currentRating) {
                    s.classList.add('filled');
                } else {
                    s.classList.remove('filled');
                }
            });
        });
    });
}

// Update statistics
function updateStats() {
    const totalItems = mediaData.length;
    const viewedCount = viewedItems.size;
    const ratedCount = Object.keys(userRatings).length;
    const movieCount = mediaData.filter(item => item.type === 'movie').length;
    const tvCount = mediaData.filter(item => item.type === 'tv_show').length;

    const averageRating = ratedCount > 0
        ? (Object.values(userRatings).reduce((a, b) => a + b, 0) / ratedCount).toFixed(1)
        : 0;

    const statsHtml = `
        <p><strong>Total Items:</strong> ${totalItems} (${movieCount} movies, ${tvCount} TV shows)</p>
        <p><strong>Showing:</strong> ${filteredData.length} items</p>
        <p><strong>Viewed:</strong> ${viewedCount} (${Math.round(viewedCount/totalItems*100)}%)</p>
        <p><strong>Rated:</strong> ${ratedCount} (${Math.round(ratedCount/totalItems*100)}%)</p>
        ${ratedCount > 0 ? `<p><strong>Avg Rating:</strong> ${averageRating} ★</p>` : ''}
    `;

    document.getElementById('stats').innerHTML = statsHtml;
}

// Sort change listener
document.getElementById('sortSelect')?.addEventListener('change', () => {
    sortCatalog();
    renderCatalog();
});

// View filter listeners
document.getElementById('showViewedOnly')?.addEventListener('change', applyFilters);
document.getElementById('showUnviewedOnly')?.addEventListener('change', applyFilters);
document.getElementById('showRatedOnly')?.addEventListener('change', applyFilters);

// Initialize on load
document.addEventListener('DOMContentLoaded', loadMediaData);
