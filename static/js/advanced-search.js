/**
 * Advanced Search and Filtering System for FloraNest Care
 * Provides intelligent search, filters, and recommendations
 */

class AdvancedSearchManager {
    constructor() {
        this.searchHistory = JSON.parse(localStorage.getItem('plant-search-history') || '[]');
        this.savedFilters = JSON.parse(localStorage.getItem('plant-saved-filters') || '{}');
        this.searchSuggestions = [];
        this.currentFilters = {};
        this.searchTimeout = null;
        this.isSearching = false;
        
        this.init();
    }
    
    init() {
        this.setupSearchInterface();
        this.setupFilters();
        this.setupSuggestions();
        this.setupSavedSearches();
        this.loadSearchSuggestions();
    }
    
    setupSearchInterface() {
        // Enhanced search input with autocomplete
        const searchContainer = document.querySelector('.search-container');
        if (!searchContainer) return;
        
        // Create advanced search interface
        const advancedSearchHTML = `
            <div class="advanced-search-container">
                <div class="search-input-wrapper">
                    <input type="search" 
                           id="advanced-search-input" 
                           class="advanced-search-input" 
                           placeholder="Search plants by name, type, care level..."
                           autocomplete="off"
                           aria-label="Search plants"
                           aria-describedby="search-suggestions">
                    <button class="search-clear-btn" id="search-clear" aria-label="Clear search">
                        <i class="fas fa-times"></i>
                    </button>
                    <button class="search-submit-btn" id="search-submit" aria-label="Search">
                        <i class="fas fa-search"></i>
                    </button>
                </div>
                
                <div class="search-suggestions" id="search-suggestions" role="listbox" aria-label="Search suggestions">
                    <!-- Suggestions will be populated here -->
                </div>
                
                <div class="search-filters-toggle">
                    <button class="filters-toggle-btn" id="filters-toggle" aria-expanded="false">
                        <i class="fas fa-filter"></i>
                        <span>Filters</span>
                        <span class="filter-count" id="filter-count" style="display: none;">0</span>
                    </button>
                    <button class="saved-searches-btn" id="saved-searches-toggle">
                        <i class="fas fa-bookmark"></i>
                        <span>Saved</span>
                    </button>
                </div>
            </div>
            
            <div class="search-filters-panel" id="search-filters-panel" style="display: none;">
                ${this.createFiltersHTML()}
            </div>
            
            <div class="saved-searches-panel" id="saved-searches-panel" style="display: none;">
                ${this.createSavedSearchesHTML()}
            </div>
        `;
        
        searchContainer.innerHTML = advancedSearchHTML;
        this.bindSearchEvents();
    }
    
    createFiltersHTML() {
        return `
            <div class="filters-content">
                <div class="filters-header">
                    <h3>Filter Plants</h3>
                    <button class="filters-clear-btn" id="filters-clear">Clear All</button>
                </div>
                
                <div class="filters-grid">
                    <!-- Category Filter -->
                    <div class="filter-group">
                        <label class="filter-label">Category</label>
                        <div class="filter-options">
                            <label class="filter-checkbox">
                                <input type="checkbox" name="category" value="indoor">
                                <span class="checkmark"></span>
                                Indoor Plants
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="category" value="outdoor">
                                <span class="checkmark"></span>
                                Outdoor Plants
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="category" value="flowering">
                                <span class="checkmark"></span>
                                Flowering Plants
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="category" value="foliage">
                                <span class="checkmark"></span>
                                Foliage Plants
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="category" value="succulent">
                                <span class="checkmark"></span>
                                Succulents
                            </label>
                        </div>
                    </div>
                    
                    <!-- Care Level Filter -->
                    <div class="filter-group">
                        <label class="filter-label">Care Level</label>
                        <div class="filter-options">
                            <label class="filter-checkbox">
                                <input type="checkbox" name="care_level" value="easy">
                                <span class="checkmark"></span>
                                Easy
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="care_level" value="moderate">
                                <span class="checkmark"></span>
                                Moderate
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="care_level" value="difficult">
                                <span class="checkmark"></span>
                                Difficult
                            </label>
                        </div>
                    </div>
                    
                    <!-- Light Requirements -->
                    <div class="filter-group">
                        <label class="filter-label">Light Requirements</label>
                        <div class="filter-options">
                            <label class="filter-checkbox">
                                <input type="checkbox" name="light" value="low">
                                <span class="checkmark"></span>
                                Low Light
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="light" value="medium">
                                <span class="checkmark"></span>
                                Medium Light
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="light" value="bright">
                                <span class="checkmark"></span>
                                Bright Light
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="light" value="direct">
                                <span class="checkmark"></span>
                                Direct Sun
                            </label>
                        </div>
                    </div>
                    
                    <!-- Water Requirements -->
                    <div class="filter-group">
                        <label class="filter-label">Water Requirements</label>
                        <div class="filter-options">
                            <label class="filter-checkbox">
                                <input type="checkbox" name="water" value="low">
                                <span class="checkmark"></span>
                                Low Water
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="water" value="moderate">
                                <span class="checkmark"></span>
                                Moderate Water
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="water" value="high">
                                <span class="checkmark"></span>
                                High Water
                            </label>
                        </div>
                    </div>
                    
                    <!-- Price Range -->
                    <div class="filter-group">
                        <label class="filter-label">Price Range</label>
                        <div class="price-range-container">
                            <input type="range" id="price-min" class="price-range" min="0" max="500" value="0">
                            <input type="range" id="price-max" class="price-range" min="0" max="500" value="500">
                            <div class="price-display">
                                <span id="price-min-display">₹0</span> - <span id="price-max-display">₹500</span>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Size Filter -->
                    <div class="filter-group">
                        <label class="filter-label">Plant Size</label>
                        <div class="filter-options">
                            <label class="filter-checkbox">
                                <input type="checkbox" name="size" value="small">
                                <span class="checkmark"></span>
                                Small (0-12")
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="size" value="medium">
                                <span class="checkmark"></span>
                                Medium (12-24")
                            </label>
                            <label class="filter-checkbox">
                                <input type="checkbox" name="size" value="large">
                                <span class="checkmark"></span>
                                Large (24"+)
                            </label>
                        </div>
                    </div>
                </div>
                
                <div class="filters-actions">
                    <button class="btn btn-outline" id="save-filter-preset">Save Preset</button>
                    <button class="btn btn-primary" id="apply-filters">Apply Filters</button>
                </div>
            </div>
        `;
    }
    
    createSavedSearchesHTML() {
        return `
            <div class="saved-searches-content">
                <div class="saved-searches-header">
                    <h3>Saved Searches</h3>
                    <button class="clear-saved-btn" id="clear-saved-searches">Clear All</button>
                </div>
                <div class="saved-searches-list" id="saved-searches-list">
                    <!-- Saved searches will be populated here -->
                </div>
                <div class="search-history">
                    <h4>Recent Searches</h4>
                    <div class="search-history-list" id="search-history-list">
                        <!-- Search history will be populated here -->
                    </div>
                </div>
            </div>
        `;
    }
    
    bindSearchEvents() {
        const searchInput = document.getElementById('advanced-search-input');
        const searchClear = document.getElementById('search-clear');
        const searchSubmit = document.getElementById('search-submit');
        const filtersToggle = document.getElementById('filters-toggle');
        const savedSearchesToggle = document.getElementById('saved-searches-toggle');
        
        // Search input events
        if (searchInput) {
            searchInput.addEventListener('input', (e) => this.handleSearchInput(e));
            searchInput.addEventListener('keydown', (e) => this.handleSearchKeydown(e));
            searchInput.addEventListener('focus', () => this.showSuggestions());
            searchInput.addEventListener('blur', () => this.hideSuggestions(200));
        }
        
        // Clear search
        if (searchClear) {
            searchClear.addEventListener('click', () => this.clearSearch());
        }
        
        // Submit search
        if (searchSubmit) {
            searchSubmit.addEventListener('click', () => this.performSearch());
        }
        
        // Toggle filters
        if (filtersToggle) {
            filtersToggle.addEventListener('click', () => this.toggleFilters());
        }
        
        // Toggle saved searches
        if (savedSearchesToggle) {
            savedSearchesToggle.addEventListener('click', () => this.toggleSavedSearches());
        }
        
        // Filter events
        this.bindFilterEvents();
    }
    
    bindFilterEvents() {
        // Filter checkboxes
        document.querySelectorAll('.filter-checkbox input').forEach(checkbox => {
            checkbox.addEventListener('change', () => this.updateFilters());
        });
        
        // Price range sliders
        const priceMin = document.getElementById('price-min');
        const priceMax = document.getElementById('price-max');
        
        if (priceMin && priceMax) {
            priceMin.addEventListener('input', () => this.updatePriceRange());
            priceMax.addEventListener('input', () => this.updatePriceRange());
        }
        
        // Filter actions
        const clearFilters = document.getElementById('filters-clear');
        const applyFilters = document.getElementById('apply-filters');
        const savePreset = document.getElementById('save-filter-preset');
        
        if (clearFilters) {
            clearFilters.addEventListener('click', () => this.clearFilters());
        }
        
        if (applyFilters) {
            applyFilters.addEventListener('click', () => this.applyFilters());
        }
        
        if (savePreset) {
            savePreset.addEventListener('click', () => this.saveFilterPreset());
        }
    }
    
    handleSearchInput(e) {
        const query = e.target.value.trim();
        
        // Clear previous timeout
        if (this.searchTimeout) {
            clearTimeout(this.searchTimeout);
        }
        
        // Show/hide clear button
        const clearBtn = document.getElementById('search-clear');
        if (clearBtn) {
            clearBtn.style.display = query ? 'flex' : 'none';
        }
        
        // Debounced search suggestions
        if (query.length >= 2) {
            this.searchTimeout = setTimeout(() => {
                this.fetchSuggestions(query);
            }, 300);
        } else {
            this.hideSuggestions();
        }
    }
    
    handleSearchKeydown(e) {
        const suggestions = document.querySelectorAll('.suggestion-item');
        const activeSuggestion = document.querySelector('.suggestion-item.active');
        
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                this.navigateSuggestions('down', suggestions);
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.navigateSuggestions('up', suggestions);
                break;
            case 'Enter':
                e.preventDefault();
                if (activeSuggestion) {
                    this.selectSuggestion(activeSuggestion);
                } else {
                    this.performSearch();
                }
                break;
            case 'Escape':
                this.hideSuggestions();
                break;
        }
    }
    
    async fetchSuggestions(query) {
        try {
            const response = await fetch(`/api/search/suggestions?q=${encodeURIComponent(query)}`);
            const suggestions = await response.json();
            
            this.searchSuggestions = suggestions;
            this.displaySuggestions(suggestions);
            
        } catch (error) {
            console.error('Error fetching suggestions:', error);
        }
    }
    
    displaySuggestions(suggestions) {
        const suggestionsContainer = document.getElementById('search-suggestions');
        if (!suggestionsContainer) return;
        
        if (suggestions.length === 0) {
            suggestionsContainer.style.display = 'none';
            return;
        }
        
        const suggestionsHTML = suggestions.map((suggestion, index) => `
            <div class="suggestion-item" data-index="${index}" data-value="${suggestion.value}">
                <div class="suggestion-icon">
                    <i class="fas ${suggestion.icon || 'fa-seedling'}"></i>
                </div>
                <div class="suggestion-content">
                    <div class="suggestion-title">${this.highlightQuery(suggestion.title, suggestion.query)}</div>
                    <div class="suggestion-type">${suggestion.type}</div>
                </div>
                ${suggestion.popular ? '<div class="suggestion-badge">Popular</div>' : ''}
            </div>
        `).join('');
        
        suggestionsContainer.innerHTML = suggestionsHTML;
        suggestionsContainer.style.display = 'block';
        
        // Bind suggestion click events
        suggestionsContainer.querySelectorAll('.suggestion-item').forEach(item => {
            item.addEventListener('click', () => this.selectSuggestion(item));
        });
    }
    
    highlightQuery(text, query) {
        if (!query) return text;
        const regex = new RegExp(`(${query})`, 'gi');
        return text.replace(regex, '<mark>$1</mark>');
    }
    
    navigateSuggestions(direction, suggestions) {
        const current = document.querySelector('.suggestion-item.active');
        let newIndex = 0;
        
        if (current) {
            const currentIndex = parseInt(current.dataset.index);
            current.classList.remove('active');
            
            if (direction === 'down') {
                newIndex = currentIndex < suggestions.length - 1 ? currentIndex + 1 : 0;
            } else {
                newIndex = currentIndex > 0 ? currentIndex - 1 : suggestions.length - 1;
            }
        }
        
        if (suggestions[newIndex]) {
            suggestions[newIndex].classList.add('active');
            suggestions[newIndex].scrollIntoView({ block: 'nearest' });
        }
    }
    
    selectSuggestion(suggestionElement) {
        const value = suggestionElement.dataset.value;
        const searchInput = document.getElementById('advanced-search-input');
        
        if (searchInput) {
            searchInput.value = value;
        }
        
        this.hideSuggestions();
        this.performSearch(value);
    }
    
    showSuggestions() {
        const suggestionsContainer = document.getElementById('search-suggestions');
        if (suggestionsContainer && suggestionsContainer.children.length > 0) {
            suggestionsContainer.style.display = 'block';
        }
    }
    
    hideSuggestions(delay = 0) {
        setTimeout(() => {
            const suggestionsContainer = document.getElementById('search-suggestions');
            if (suggestionsContainer) {
                suggestionsContainer.style.display = 'none';
            }
        }, delay);
    }
    
    clearSearch() {
        const searchInput = document.getElementById('advanced-search-input');
        if (searchInput) {
            searchInput.value = '';
            searchInput.focus();
        }
        
        const clearBtn = document.getElementById('search-clear');
        if (clearBtn) {
            clearBtn.style.display = 'none';
        }
        
        this.hideSuggestions();
    }
    
    async performSearch(query = null) {
        const searchInput = document.getElementById('advanced-search-input');
        const searchQuery = query || (searchInput ? searchInput.value.trim() : '');
        
        if (!searchQuery) return;
        
        // Add to search history
        this.addToSearchHistory(searchQuery);
        
        // Show loading state
        this.setSearchLoading(true);
        
        try {
            // Build search parameters
            const params = new URLSearchParams({
                q: searchQuery,
                ...this.currentFilters
            });
            
            // Perform search
            const response = await fetch(`/api/search/plants?${params}`);
            const results = await response.json();
            
            // Display results
            this.displaySearchResults(results);
            
            // Hide suggestions
            this.hideSuggestions();
            
        } catch (error) {
            console.error('Search error:', error);
            this.showSearchError('Search failed. Please try again.');
        } finally {
            this.setSearchLoading(false);
        }
    }
    
    displaySearchResults(results) {
        // This method should be implemented based on your results display needs
        console.log('Search results:', results);
        
        // Example: trigger a custom event that other components can listen to
        document.dispatchEvent(new CustomEvent('searchResults', {
            detail: { results, query: this.lastQuery, filters: this.currentFilters }
        }));
    }
    
    setSearchLoading(loading) {
        this.isSearching = loading;
        const searchSubmit = document.getElementById('search-submit');
        
        if (searchSubmit) {
            const icon = searchSubmit.querySelector('i');
            if (loading) {
                icon.className = 'fas fa-spinner fa-spin';
                searchSubmit.disabled = true;
            } else {
                icon.className = 'fas fa-search';
                searchSubmit.disabled = false;
            }
        }
    }
    
    showSearchError(message) {
        // Use core.js ui — no dependency on realTimeManager
        if (window.AppCore?.ui) {
            window.AppCore.ui.showNotification(message, 'error');
        } else {
            console.error('[AdvancedSearch]', message);
        }
    }
    
    addToSearchHistory(query) {
        // Remove if already exists
        this.searchHistory = this.searchHistory.filter(item => item.query !== query);
        
        // Add to beginning
        this.searchHistory.unshift({
            query: query,
            timestamp: new Date().toISOString(),
            filters: { ...this.currentFilters }
        });
        
        // Keep only last 10 searches
        this.searchHistory = this.searchHistory.slice(0, 10);
        
        // Save to localStorage
        localStorage.setItem('plant-search-history', JSON.stringify(this.searchHistory));
        
        // Update UI
        this.updateSearchHistoryDisplay();
    }
    
    updateSearchHistoryDisplay() {
        const historyList = document.getElementById('search-history-list');
        if (!historyList) return;
        
        const historyHTML = this.searchHistory.map(item => `
            <div class="history-item" data-query="${item.query}">
                <div class="history-content">
                    <span class="history-query">${item.query}</span>
                    <span class="history-time">${this.formatTime(item.timestamp)}</span>
                </div>
                <button class="history-remove" data-query="${item.query}">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');
        
        historyList.innerHTML = historyHTML;
        
        // Bind events
        historyList.querySelectorAll('.history-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (!e.target.closest('.history-remove')) {
                    this.performSearch(item.dataset.query);
                }
            });
        });
        
        historyList.querySelectorAll('.history-remove').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.removeFromSearchHistory(btn.dataset.query);
            });
        });
    }
    
    removeFromSearchHistory(query) {
        this.searchHistory = this.searchHistory.filter(item => item.query !== query);
        localStorage.setItem('plant-search-history', JSON.stringify(this.searchHistory));
        this.updateSearchHistoryDisplay();
    }
    
    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);
        
        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        return date.toLocaleDateString();
    }
    
    // Filter management methods
    toggleFilters() {
        const panel = document.getElementById('search-filters-panel');
        const toggle = document.getElementById('filters-toggle');
        
        if (panel && toggle) {
            const isOpen = panel.style.display !== 'none';
            panel.style.display = isOpen ? 'none' : 'block';
            toggle.setAttribute('aria-expanded', !isOpen);
            toggle.classList.toggle('active', !isOpen);
        }
    }
    
    toggleSavedSearches() {
        const panel = document.getElementById('saved-searches-panel');
        const toggle = document.getElementById('saved-searches-toggle');
        
        if (panel && toggle) {
            const isOpen = panel.style.display !== 'none';
            panel.style.display = isOpen ? 'none' : 'block';
            toggle.classList.toggle('active', !isOpen);
            
            if (!isOpen) {
                this.updateSearchHistoryDisplay();
            }
        }
    }
    
    updateFilters() {
        this.currentFilters = {};
        
        // Collect checkbox filters
        document.querySelectorAll('.filter-checkbox input:checked').forEach(checkbox => {
            const name = checkbox.name;
            const value = checkbox.value;
            
            if (!this.currentFilters[name]) {
                this.currentFilters[name] = [];
            }
            this.currentFilters[name].push(value);
        });
        
        // Collect price range
        const priceMin = document.getElementById('price-min');
        const priceMax = document.getElementById('price-max');
        
        if (priceMin && priceMax) {
            this.currentFilters.price_min = priceMin.value;
            this.currentFilters.price_max = priceMax.value;
        }
        
        // Update filter count
        this.updateFilterCount();
    }
    
    updateFilterCount() {
        const filterCount = document.getElementById('filter-count');
        const count = Object.keys(this.currentFilters).length;
        
        if (filterCount) {
            if (count > 0) {
                filterCount.textContent = count;
                filterCount.style.display = 'inline';
            } else {
                filterCount.style.display = 'none';
            }
        }
    }
    
    updatePriceRange() {
        const priceMin = document.getElementById('price-min');
        const priceMax = document.getElementById('price-max');
        const priceMinDisplay = document.getElementById('price-min-display');
        const priceMaxDisplay = document.getElementById('price-max-display');
        
        if (priceMin && priceMax && priceMinDisplay && priceMaxDisplay) {
            const minVal = parseInt(priceMin.value);
            const maxVal = parseInt(priceMax.value);
            
            // Ensure min doesn't exceed max
            if (minVal > maxVal) {
                priceMin.value = maxVal;
            }
            
            priceMinDisplay.textContent = `₹${priceMin.value}`;
            priceMaxDisplay.textContent = `₹${priceMax.value}`;
            
            this.updateFilters();
        }
    }
    
    clearFilters() {
        // Clear all checkboxes
        document.querySelectorAll('.filter-checkbox input').forEach(checkbox => {
            checkbox.checked = false;
        });
        
        // Reset price range
        const priceMin = document.getElementById('price-min');
        const priceMax = document.getElementById('price-max');
        
        if (priceMin && priceMax) {
            priceMin.value = 0;
            priceMax.value = 500;
            this.updatePriceRange();
        }
        
        this.currentFilters = {};
        this.updateFilterCount();
    }
    
    applyFilters() {
        this.updateFilters();
        this.performSearch();
        this.toggleFilters(); // Close filters panel
    }
    
    saveFilterPreset() {
        const presetName = prompt('Enter a name for this filter preset:');
        if (!presetName) return;
        
        this.savedFilters[presetName] = { ...this.currentFilters };
        localStorage.setItem('plant-saved-filters', JSON.stringify(this.savedFilters));
        
        // Show success notification
        if (window.realTimeManager) {
            window.realTimeManager.handleNewNotification({
                title: 'Filter Preset Saved',
                message: `"${presetName}" has been saved to your filter presets.`,
                type: 'success'
            });
        }
    }
    
    async loadSearchSuggestions() {
        try {
            const response = await fetch('/api/search/popular-terms');
            const popularTerms = await response.json();
            
            // Store popular terms for offline use
            localStorage.setItem('plant-popular-terms', JSON.stringify(popularTerms));
            
        } catch (error) {
            console.error('Error loading popular search terms:', error);
        }
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Only initialize if we're on a page with search functionality
    if (document.querySelector('.search-container')) {
        window.advancedSearchManager = new AdvancedSearchManager();
    }
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AdvancedSearchManager;
}