// --- OOP Class Definitions ---

class AnimeManager {
    // This constructor method initializes the Manager object's properties.
    constructor() {
        // These properties store the constant API endpoints used for data fetching.
        this.JIKAN_API_URL = "https://api.jikan.moe/v4/anime";
        this.JIKAN_GENRE_URL = "https://api.jikan.moe/v4/genres/anime";

        // This array holds the specific genres allowed for filtering, based on project constraints.
        this.HARDCODED_GENRES = new Array(
            "Action", "Adventure", "Comedy", "Drama", "Fantasy",
            "Music", "Romance", "Sci-Fi", "Seinen", "Shojo",
            "Shonen", "Slice of life", "Sports", "Supernatural", "Thriller"
        );

        // These properties manage the application's mutable state, storing fetched data and search context.
        this.allGenres = new Array();
        this.currentAnimesData = new Array();
        this.currentSearchType = 'popular-anime';
        this.currentSearchQuery = '';

        // This instantiates the ViewRenderer object, establishing communication between the Manager (Controller) and the Renderer (View).
        this.viewRenderer = new ViewRenderer(this);
    }

    // --- Utility Methods ---

    // This method ensures that null or undefined text values are converted to the display string "N/A". 
    // It is used for safely rendering data received from the API or database.
    safeString(text) {
        let result = text;
        if (result === null) {
            result = "N/A";
        } else if (typeof result === "undefined") {
            result = "N/A";
        }
        return result;
    }

    // This method constructs a new anime data record for the wishlist. 
    // It includes new fields for the user's review and the MyAnimeList URL.
    createAnimeEntry(id, title, synopsis, score, imageUrl, malUrl) {
        const animeEntry = new Object();
        animeEntry.id = id;
        animeEntry.title = title;
        animeEntry.synopsis = synopsis;
        animeEntry.score = score;
        animeEntry.imageUrl = imageUrl; 
        
        // NEW: Fields for review and MAL link
        animeEntry.userRating = this.safeString(score); // Start with API score or N/A
        animeEntry.userNotes = ""; // User's personal review notes
        animeEntry.malUrl = malUrl; // Link to MyAnimeList page

        // These lines create a default "N/A" genre object and wrap it in an array property.
        const defaultGenre = new Object();
        defaultGenre.name = "N/A";

        animeEntry.genres = new Array();
        animeEntry.genres.push(defaultGenre);
        
        return animeEntry;
    }

    // --- Filter and Sort Logic ---

    // This method determines the active sorting order (by popularity or newest date) based on the state of the radio buttons in the UI.
    getSortOrder() {
        let sortOrder = "popularity";
        if (document.getElementById('sort-newest').checked) {
            sortOrder = "newest";
        }
        return sortOrder;
    }

    // This method applies sorting (for search results) to the provided array of anime objects.
    applyFiltersAndSort(animesToProcess, isWishlist) {
        let filteredAnimes = animesToProcess;

        if (isWishlist) {
            // Wishlist now displays all saved items in their saved order.
            return filteredAnimes;
        } 
        
        // This block handles sorting logic for search results.
        const sortOrder = this.getSortOrder();
        if (sortOrder === "popularity") {
            // This code sorts the results primarily based on the 'score' property in descending order.
            filteredAnimes.sort((a, b) => {
                const scoreA = parseFloat(this.safeString(b.score));
                const scoreB = parseFloat(this.safeString(a.score));
                
                if (scoreA > scoreB) {
                    return 1; 
                } else if (scoreA < scoreB) {
                    return -1; 
                } else {
                    return 0; 
                }
            });
        } else if (sortOrder === "newest") {
            // This code sorts the results by the 'start_date' property, showing the newest dates first.
            filteredAnimes.sort((a, b) => {
                let startDateA = '1970-01-01';
                if (a.start_date) {
                    startDateA = a.start_date;
                }

                let startDateB = '1970-01-01';
                if (b.start_date) {
                    startDateB = b.start_date;
                }
                
                // The difference between Date objects achieves the sorting.
                return new Date(this.safeString(startDateB)) - new Date(this.safeString(startDateA));
            });
        }

        return filteredAnimes;
    }

    // --- API Interaction and Main Flow ---

    // This asynchronous method fetches the master list of anime genres from the Jikan API. 
    // It filters the list against the allowed genres and updates the view via the renderer.
    async fetchAndPopulateGenres() {
        const response = await fetch(this.JIKAN_GENRE_URL);
        
        // This check handles non-success HTTP status codes (e.g., 404, 500) and stops execution upon error.
        if (response.status >= 400) {
            console.error("HTTP error fetching genres:", response.status);
            return;
        }

        const json = await response.json();
        
        // This filters the genre data to keep only those included in the predefined HARDCODED_GENRES list.
        this.allGenres = json.data.filter(genre => this.HARDCODED_GENRES.includes(genre.name));
        
        // This calls the ViewRenderer to dynamically update the genre menu.
        this.viewRenderer.renderGenreMenu(this.allGenres);
    }

    // This method orchestrates the main search process: building the API query, fetching data, applying client-side sort, and displaying results.
    async fetchAndDisplayResults(queryType, specificQuery, applyLocalFilters) {
        let url = "";

        // This series of conditional statements constructs the appropriate Jikan API query URL based on the search context (e.g., search term, popular list, genre filter).
        if (queryType === "filtered-genre") {
            const genreObj = this.allGenres.find(g => g.name === specificQuery);
            if (genreObj) {
                url = this.JIKAN_API_URL + "?genres=" + genreObj.mal_id + "&sfw";
            } else { 
                this.viewRenderer.renderSearchResults(new Array()); 
                return; 
            }
        } else if (queryType === "search-term") {
            if (specificQuery.length === 0) { 
                this.viewRenderer.renderSearchResults(new Array()); 
                return; 
            } 
            url = this.JIKAN_API_URL + "?q=" + specificQuery + "&sfw"; 
        } else if (queryType === "new-anime") {
            url = this.JIKAN_API_URL + "?q=&status=airing&order_by=start_date&sort=desc&sfw"; 
        } else if (queryType === "popular-anime") {
            url = this.JIKAN_API_URL + "?q=&order_by=popularity&sort=asc&sfw"; 
        } else { 
            this.viewRenderer.renderSearchResults(new Array()); 
            return; 
        }

        // The current search context is updated to maintain state across application changes.
        this.currentSearchType = queryType;
        this.currentSearchQuery = specificQuery;
        
        // This calls the renderer to show a 'Loading' message in the UI.
        this.viewRenderer.showLoading();

        // Data is fetched from the constructed URL.
        const response = await fetch(url);
        
        // This check ensures that the application handles non-successful HTTP responses gracefully.
        if (response.status >= 400) {
            console.error("HTTP error during API fetch:", response.status);
            this.viewRenderer.renderSearchResults(new Array()); 
            return;
        }

        const json = await response.json();
        this.currentAnimesData = json.data;
        
        // Client-side filtering/sorting is applied if the user has requested a sort change.
        let processedAnimes = this.currentAnimesData;
        if (applyLocalFilters === true) {
            processedAnimes = this.applyFiltersAndSort(this.currentAnimesData, false);
        }
        
        // The final processed data is passed to the renderer for display.
        this.viewRenderer.renderSearchResults(processedAnimes);
    }

    // This method retrieves saved anime data from the local Electron database. 
    async loadWishlist() { 
        // This calls the Electron API to get the persistent list of anime.
        const animes = await window.electronAPI.getAnimes();
        this.currentAnimesData = animes;
        
        // The list is rendered directly as retrieved (no filters applied).
        this.viewRenderer.renderWishlist(this.currentAnimesData);
    }
    
    // NEW: Method to update an existing anime entry in the wishlist (the 'Update' part of CRUD).
    async updateAnime(id, userRating, userNotes) {
        // Find the anime currently in the Manager's local state.
        const animeToUpdate = this.currentAnimesData.find(a => a.id === id);
        
        if (animeToUpdate) {
            // Update the fields with the new user input.
            animeToUpdate.userRating = userRating;
            animeToUpdate.userNotes = userNotes;
            
            // Call the Electron API to update the entry in the persistent storage.
            await window.electronAPI.updateAnime(animeToUpdate);
            alert("Review saved!");
            
            // Reload the wishlist to display the new information.
            this.loadWishlist(); 
        } else {
            alert("Error: Anime not found in wishlist.");
        }
    }

    // This method sends a request to the Electron API to remove a specified anime ID from the local wishlist. 
    // It reloads the list afterward to update the UI.
    async deleteAnime(id) {
        await window.electronAPI.deleteAnime(id);
        this.loadWishlist(); 
    }
}


// Class responsible for all DOM manipulation, event binding, and presentation.
// It acts as the View/Presenter, receiving data from the Manager and updating the UI.
class ViewRenderer {
    constructor(manager) {
        // This stores a reference to the AnimeManager instance.
        this.manager = manager; 
        // These calls set up initial state and events for the application interface.
        this.bindEvents(); 
        // NEW: Binds the modal events
        this.bindModalEvents();
    }
    
    // --- Modal Functions ---
    
    // NEW: Opens the review modal, populating it with existing data if available.
    openReviewModal(anime) {
        document.getElementById('review-anime-id').value = anime.id;
        document.getElementById('modal-anime-title').textContent = `Review: ${anime.title}`;
        document.getElementById('user-rating').value = anime.userRating && anime.userRating !== "N/A" ? anime.userRating : '';
        document.getElementById('user-notes').value = anime.userNotes || '';
        document.getElementById('review-modal').style.display = 'block';
    }

    // NEW: Closes the review modal.
    closeReviewModal() {
        document.getElementById('review-modal').style.display = 'none';
        // Clear inputs upon closing
        document.getElementById('review-form').reset();
    }
    
    // --- Navigation and State Helpers ---

    // This method clears the search input field and resets the search state variables in the Manager.
    resetSearchContext() {
        document.getElementById('search-term').value = "";
        this.manager.currentSearchType = 'popular-anime';
        this.manager.currentSearchQuery = '';
    }

    // This method controls the application's single-page navigation, hiding all sections and showing only the target section. 
    // It triggers data loading in the Manager when navigating to an explore or wishlist screen.
    navigateToSection(sectionId) {
        // This series of lines ensures all main content areas are hidden first.
        document.getElementById('search-section').style.display = 'none';
        document.getElementById('wishlist-section').style.display = 'none';
        document.getElementById('genre-menu').style.display = 'none';
        
        // This hides the filter and sort bars.
        document.getElementById('search-sort-filter').style.display = 'none';
        
        // This block determines if the target section is one of the search or explore views.
        let isSearchSection = false;
        if (sectionId === 'search') {
            isSearchSection = true;
        } else if (sectionId === 'new-anime') {
            isSearchSection = true;
        } else if (sectionId === 'popular-anime') {
            isSearchSection = true;
        } else if (sectionId === 'filtered-genre') {
            isSearchSection = true;
        }

        // This shows the correct section and calls the appropriate handler to load data.
        if (isSearchSection) {
            document.getElementById('search-section').style.display = 'block';
            document.getElementById('search-sort-filter').style.display = 'flex'; 
            
            if (sectionId === 'new-anime') {
                this.handleNewAnimeSearch();
            } else if (sectionId === 'popular-anime') {
                this.handlePopularAnimeSearch();
            }
        } else if (sectionId === 'wishlist') {
            document.getElementById('wishlist-section').style.display = 'block';
            this.manager.loadWishlist();
        } else if (sectionId === 'genre-page') {
            document.getElementById('genre-menu').style.display = 'block';
        }
    }

    // --- Event Handlers (Delegate to Manager) ---

    // This handler reads the search input and initiates the search process by calling the Manager.
    async handleSearchAnime() {
        const searchTerm = document.getElementById("search-term").value.trim();
        
        if (searchTerm.length === 0) {
            // If the search field is empty, it reverts to showing popular anime.
            document.getElementById('search-term').value = "";
            await this.manager.fetchAndDisplayResults("popular-anime", "", false);
        } else {
            // Otherwise, it performs a text-based search.
            await this.manager.fetchAndDisplayResults("search-term", searchTerm, false);
        }
    }

    // This handler is called when a genre link is clicked, navigating to the search view and filtering results by the selected genre.
    handleGenreSelection(genreName) {
        this.navigateToSection('search');
        this.resetSearchContext(); 
        this.manager.fetchAndDisplayResults("filtered-genre", genreName, false); 
    }

    // This handles navigation and data loading for the "New Anime" exploration section.
    handleNewAnimeSearch() {
        this.resetSearchContext();
        this.manager.fetchAndDisplayResults("new-anime", "", false);
    }

    // This handles navigation and data loading for the default "Popular Anime" section.
    handlePopularAnimeSearch() {
        this.resetSearchContext();
        this.manager.fetchAndDisplayResults("popular-anime", "", false);
    }

    // This handler applies the selected sort order (newest/popular) to the current search view by requesting data reload from the Manager.
    handleApplySearchFilters() {
        this.resetSearchContext(); 
        const sortOrder = this.manager.getSortOrder();

        if (sortOrder === "newest") {
            this.manager.fetchAndDisplayResults("new-anime", "", true);
        } else {
            this.manager.fetchAndDisplayResults("popular-anime", "", true);
        }
    }
    
    // NEW: Handles form submission for saving the review.
    handleSaveReview(event) {
        event.preventDefault();
        
        const id = document.getElementById('review-anime-id').value;
        const rating = document.getElementById('user-rating').value;
        const notes = document.getElementById('user-notes').value.trim();
        
        // Validation to ensure rating is within 1-10
        if (rating < 1 || rating > 10) {
            alert("Please enter a rating between 1 and 10.");
            return;
        }

        // Delegate the update to the manager
        this.manager.updateAnime(id, rating, notes);
        this.closeReviewModal();
    }

    // --- Rendering Methods ---

    // This method clears the search results area and inserts a simple text loading indicator.
    showLoading() {
        const searchResults = document.getElementById("search-results");
        searchResults.innerHTML = "<li>Loading results...</li>";
    }

    // This method dynamically creates and populates the clickable genre links for the genre menu.
    renderGenreMenu(genres) {
        const genreContainer = document.getElementById('genre-list-container');
        genreContainer.innerHTML = ""; 
        
        // This loop creates the required DOM elements for each available genre.
        genres.forEach(genre => {
            // Creation of the clickable genre link.
            const genreLink = document.createElement('a');
            genreLink.href = "#";
            genreLink.classList.add('genre-item');
            genreLink.textContent = genre.name;
            genreLink.addEventListener('click', (e) => {
                e.preventDefault();
                this.handleGenreSelection(genre.name); 
            });
            genreContainer.appendChild(genreLink);
        });
    }

    // This method iterates through the processed anime data and generates the HTML structure for the search results page.
    // It is updated to capture the MAL URL.
    renderSearchResults(processedAnimes) {
        const searchResults = document.getElementById("search-results");
        searchResults.innerHTML = "";

        // This handles the case where no anime are returned by the API or filters.
        if (processedAnimes.length === 0) {
             searchResults.innerHTML = "<li>No anime found matching your criteria.</li>";
             return;
        }

        // This loop creates and inserts the list item element for each search result.
        processedAnimes.forEach((animeData) => {
            const anime = animeData;
            const li = document.createElement("li");
            
            let imageUrl = anime.images.jpg.image_url; 
            let title = this.manager.safeString(anime.title);
            let synopsis = this.manager.safeString(anime.synopsis);
            let score = this.manager.safeString(anime.score);
            // NEW: Capture the MAL URL
            let malUrl = this.manager.safeString(anime.url);
            
            // This logic formats and truncates the genre list for display purposes.
            let genreNames = new Array();
            if (anime.genres) {
                genreNames = anime.genres.map(g => g.name).filter(name => this.manager.HARDCODED_GENRES.includes(name));
            }

            let displayGenres = genreNames.slice(0, 3).join(', ');
            if (genreNames.length > 3) {
                displayGenres = displayGenres + '...';
            }

            // This logic generates a truncated synopsis preview.
            let synopsis_snippet = this.manager.safeString(synopsis).substring(0, 150);
            if (this.manager.safeString(synopsis).length > 150) {
                synopsis_snippet = synopsis_snippet + "...";
            }
            
            // The HTML structure for the result card is set.
            li.innerHTML = `
                <div class="search-result-content">
                    <img src="${imageUrl}" alt="${title} Poster" class="anime-poster">
                    <div class="text-details">
                        <h3>${title}</h3>
                        <p>Score: ${score}</p>
                        <p>Genre: ${displayGenres}</p> 
                        <p>Synopsis: ${synopsis_snippet}</p>
                    </div>
                </div>
            `;
            
            // The "Add to Wishlist" button is created.
            const selectBtn = document.createElement("button");
            selectBtn.textContent = "Add to Wishlist";
            
            let mal_id_str = anime.mal_id.toString();

            // The click handler for adding the anime is implemented here.
            selectBtn.onclick = () => { 
                // Pass malUrl to the creation function
                const animeToAdd = this.manager.createAnimeEntry(mal_id_str, title, synopsis, score, imageUrl, malUrl);
                
                if (anime.genres) {
                    animeToAdd.genres = anime.genres;
                } else {
                    animeToAdd.genres = new Array();
                }
                
                // The Electron API is called to save the new entry.
                window.electronAPI.addAnime(animeToAdd).then(() => {
                    alert("Added to wishlist!"); 
                    this.navigateToSection('wishlist');
                });
            };
            
            li.appendChild(selectBtn);
            searchResults.appendChild(li);
        });
    }

    // This method takes the locally stored and processed anime data and renders the list for the wishlist section.
    // It is updated to include the Review button, MAL link, and display the user's saved review.
    renderWishlist(processedAnimes) {
        const list = document.getElementById("list");
        list.innerHTML = ""; 

        // This loop generates the list items for each entry in the wishlist.
        processedAnimes.forEach((a) => {
            const li = document.createElement("li");
            const defaultImageUrl = "https://cdn.myanimelist.net/img/sp/icon/apple-touch-icon-256.png"; 
            
            // The image URL is safely checked and used.
            let displayImageUrl = defaultImageUrl;
            if (a.imageUrl) {
                displayImageUrl = a.imageUrl;
            }
            
            // Genres are formatted for display.
            let genreNames = new Array();
            if (a.genres) {
                genreNames = a.genres.map(g => g.name).filter(n => n !== "N/A");
            }
            
            const joinedGenres = genreNames.slice(0, 3).join(', ');
            
            let displayGenres = "N/A";
            if (joinedGenres.length > 0) {
                displayGenres = joinedGenres;
            }

            // All displayed properties are passed through the safeString utility.
            const safeTitle = this.manager.safeString(a.title);
            const safeID = this.manager.safeString(a.id);
            const safeScore = this.manager.safeString(a.score);
            const safeSynopsis = this.manager.safeString(a.synopsis);
            
            // NEW: User-specific data
            const userRating = this.manager.safeString(a.userRating);
            const userNotes = this.manager.safeString(a.userNotes);
            
            // The HTML structure for the wishlist card is set.
            li.innerHTML = `
                <div class="search-result-content">
                    <img src="${displayImageUrl}" alt="${safeTitle} Poster" class="anime-poster">
                    <div class="text-details">
                        <h3>${safeTitle}</h3>
                        <p>ID: ${safeID}</p>
                        <p>MAL Score: ${safeScore}</p>
                        <p>Genre: ${displayGenres}</p>
                        <p>Synopsis: ${safeSynopsis.substring(0, 150)}...</p>
                        <div class="user-review-info">
                            <h4>My Review:</h4>
                            <p><strong>My Score: ${userRating}</strong></p>
                            ${userNotes !== "N/A" && userNotes.length > 0 ? `<p>Notes: ${userNotes}</p>` : '<p>No personal review added yet.</p>'}
                        </div>
                    </div>
                </div>
                <div class="wishlist-actions">
                    <button class="review-btn" onclick="window.animeApp.manager.viewRenderer.openReviewModal(window.animeApp.manager.currentAnimesData.find(x => x.id === '${safeID}'))">Review/Edit</button>
                    
                    ${a.malUrl && a.malUrl !== "N/A" ? 
                        `<a href="${a.malUrl}" target="_blank" class="mal-link-btn">MyAnimeList 🔗</a>` : 
                        ''
                    }
                    
                    <button class="remove-btn" onclick="window.animeApp.manager.deleteAnime('${safeID}')">Remove</button>
                </div>
            `;
            list.appendChild(li);
        });
    }

    // --- Event Binding ---

    // NEW: Binds events for the modal (pop-up)
    bindModalEvents() {
        document.getElementById('close-review-modal').addEventListener('click', () => this.closeReviewModal());
        document.getElementById('review-form').addEventListener('submit', (e) => this.handleSaveReview(e));
        
        // Close modal when clicking outside (window click)
        window.addEventListener('click', (event) => {
            const modal = document.getElementById('review-modal');
            if (event.target === modal) {
                this.closeReviewModal();
            }
        });
    }

    // This method sets up all necessary event listeners on the UI elements, linking user actions to the appropriate ViewRenderer handler methods.
    bindEvents() {
        // Event listeners for search and filter controls.
        document.getElementById("searchBtn").addEventListener("click", () => this.handleSearchAnime());
        document.getElementById("applySearchFiltersBtn").addEventListener("click", () => this.handleApplySearchFilters());
        document.getElementById("closeGenreMenuBtn").addEventListener("click", (event) => {
            event.preventDefault();
            this.navigateToSection('popular-anime');
        });
        
        // Navigation Menu links
        document.getElementById("menu-new").addEventListener("click", (event) => {
            event.preventDefault();
            this.navigateToSection('new-anime');
        });
        document.getElementById("menu-popular").addEventListener("click", (event) => {
            event.preventDefault();
            this.navigateToSection('popular-anime');
        });
        document.getElementById("menu-genre").addEventListener("click", (event) => {
            event.preventDefault();
            this.navigateToSection('genre-page');
        });
        document.getElementById("menu-wishlist").addEventListener("click", (event) => {
            event.preventDefault();
            this.navigateToSection('wishlist');
        });
    }

    // This method is the final step in the application's initialization, triggering the initial data load and setting the starting view.
    initialize() {
        this.manager.fetchAndPopulateGenres();
        this.navigateToSection('popular-anime'); 
    }
}

// --- Application Entry Point ---

document.addEventListener("DOMContentLoaded", () => {
    // A global object is created to hold the application instances, enabling access to the Manager from global event handlers (like deleteAnime onclick).
    window.animeApp = new Object();
    
    // The main data controller (Manager) is instantiated.
    window.animeApp.manager = new AnimeManager();
    
    // The ViewRenderer instance is referenced.
    window.animeApp.viewRenderer = window.animeApp.manager.viewRenderer;
    
    // The application lifecycle begins.
    window.animeApp.viewRenderer.initialize();
});