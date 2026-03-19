// js/ui.js
// Handles DOM interactions, tooltips, modals, and settings

const UI = {
    tooltip: null,
    modal: null,
    settingsPanel: null,
    audioCtx: null,
    animationsEnabled: true,
    liveTimeInterval: null,
    
    init() {
        this.tooltip = document.getElementById("hover-tooltip");
        this.modal = document.getElementById("country-modal");
        this.settingsPanel = document.getElementById("settings-panel");
        
        // Load saved theme
        const savedTheme = localStorage.getItem("selected-theme") || "dark";
        const themeSelect = document.getElementById("theme-select");
        if (themeSelect) themeSelect.value = savedTheme;
        this.setTheme(savedTheme);

        this.initAudio();
        this.bindEvents();
    },

    setTheme(theme) {
        document.body.classList.remove("theme-dark", "theme-light", "theme-earth");
        document.body.classList.add(`theme-${theme}`);
        localStorage.setItem("selected-theme", theme);
        
        if (typeof MapRenderer !== 'undefined' && MapRenderer.updateTheme) {
            MapRenderer.updateTheme(theme);
        }
    },

    bindEvents() {
        // Modal Close
        document.querySelector(".close-btn").addEventListener("click", () => this.closeModal());
        this.modal.addEventListener("click", (e) => {
            if (e.target === this.modal) this.closeModal();
        });

        // Settings Panel
        document.getElementById("btn-settings").addEventListener("click", () => {
            this.settingsPanel.classList.toggle("hidden");
            this.playClickSound();
        });
        document.getElementById("close-settings").addEventListener("click", () => {
            this.settingsPanel.classList.add("hidden");
            this.playClickSound();
        });

        // Globe Toggle
        const globeBtn = document.getElementById("btn-toggle-globe");
        globeBtn.addEventListener("click", () => {
            MapRenderer.toggleGlobeMode();
            const isGlobe = MapRenderer.isGlobeMode;
            globeBtn.querySelector("span").textContent = isGlobe ? "2D Map" : "3D Globe";
            globeBtn.classList.toggle("active-btn", isGlobe);
            this.playClickSound();
        });

        // Solar System Toggle
        const solarBtn = document.getElementById("btn-solar-system");
        if (solarBtn) {
            solarBtn.addEventListener("click", () => {
                if (typeof SolarSystem !== 'undefined') {
                    SolarSystem.toggleView();
                    const isActive = SolarSystem.isActive;
                    solarBtn.querySelector("span").textContent = isActive ? "Earth View" : "Solar View";
                    solarBtn.classList.toggle("active-btn", isActive);
                }
                this.playClickSound();
            });
        }

        // Color Picker
        document.getElementById("color-picker").addEventListener("input", (e) => {
            document.documentElement.style.setProperty("--highlight-color", e.target.value);
        });

        // Theme Selector
        const themeSelect = document.getElementById("theme-select");
        if (themeSelect) {
            themeSelect.addEventListener("change", (e) => {
                this.setTheme(e.target.value);
                this.playClickSound();
            });
        }

        // Map Style
        const styleSelect = document.getElementById("map-style-select");
        if(styleSelect) {
            styleSelect.addEventListener("change", (e) => {
                if (e.target.value === 'minimal') {
                    document.documentElement.style.setProperty('--land-stroke', 'transparent');
                } else {
                    document.documentElement.style.setProperty('--land-stroke', '#30363d');
                }
            });
        }

        // Animations Toggle
        const animToggle = document.getElementById("toggle-animations");
        if(animToggle) {
            animToggle.addEventListener("change", (e) => {
                this.animationsEnabled = e.target.checked;
                if(this.animationsEnabled) {
                    document.body.classList.add("animations-enabled");
                } else {
                    document.body.classList.remove("animations-enabled");
                }
            });
            // Initial execution
            if(animToggle.checked) {
                document.body.classList.add("animations-enabled");
            }
        }

        // Home Country Selector
        const homeSelect = document.getElementById("home-country-select");
        if (homeSelect) {
            homeSelect.addEventListener("change", (e) => {
                this.setHomeCountry(e.target.value);
                this.playClickSound();
            });
        }

        // Search
        const searchInput = document.getElementById("country-search");
        const resultsContainer = document.getElementById("search-results");
        
        if (searchInput && resultsContainer) {
            searchInput.addEventListener("input", (e) => {
                const query = e.target.value.trim();
                if (query.length < 2) {
                    resultsContainer.classList.add("hidden");
                    return;
                }
                
                const results = DataService.searchCountries(query);
                this.renderSearchResults(results);
            });
            
            // Hide search when clicking outside
            document.addEventListener("click", (e) => {
                if(!e.target.closest(".search-bar")) {
                    resultsContainer.classList.add("hidden");
                }
            });
        }
    },

    renderSearchResults(results) {
        const container = document.getElementById("search-results");
        container.innerHTML = "";
        
        if (results.length === 0) {
            container.innerHTML = `<div class="search-result-item" style="color:var(--text-secondary);">No results found</div>`;
        } else {
            results.slice(0, 8).forEach(country => {
                const item = document.createElement("div");
                item.className = "search-result-item";
                item.innerHTML = `<img src="${country.flags.svg}" alt="flag"> <span>${country.name.common}</span>`;
                item.addEventListener("click", () => {
                    this.playClickSound();
                    container.classList.add("hidden");
                    
                    // The MapRenderer id uses 3 digit numeric code without leading zeroes usually, but ccn3 comes with leading zeroes from RestCountries. 
                    // Need to match them as numbers to be safe.
                    const targetId = parseInt(country.ccn3, 10);
                    const feature = MapRenderer.features.find(f => parseInt(f.id, 10) === targetId);
                    
                    if (feature) {
                        MapRenderer.zoomToCountry(feature);
                        MapRenderer.highlightCountry(feature.id);
                        setTimeout(() => this.openModal(country), 1200);
                    } else {
                        console.warn("Could not find matching feature for", country.name.common, targetId);
                        this.openModal(country);
                    }
                });
                container.appendChild(item);
            });
        }
        container.classList.remove("hidden");
    },

    handleMouseEnter(event, feature) {
        if (!feature || !feature.id) return;
        MapRenderer.highlightCountry(feature.id);
        
        if (this.animationsEnabled) this.playHoverSound();

        // Need to parse feature id because map geojson uses number or string
        const featureId = parseInt(feature.id, 10);
        
        // Find country info by matching ccn3
        let info = null;
        for (let [key, val] of DataService.countriesData.entries()) {
            if (parseInt(key, 10) === featureId) {
                info = val; break;
            }
        }

        const name = info ? info.name.common : (feature.properties?.name || "Unknown Area");
        let time = "--:--:--";
        let flagUrl = "";

        if (info) {
            if(info.timezones) time = DataService.getLocalTime(info.timezones);
            if(info.flags) flagUrl = info.flags.svg;
        }

        this.updateTooltip(name, time, flagUrl);
        this.tooltip.classList.add("visible");
        
        // Start live time updating
        if(this.liveTimeInterval) clearInterval(this.liveTimeInterval);
        this.liveTimeInterval = setInterval(() => {
            if (info && info.timezones && this.tooltip.classList.contains("visible")) {
                this.tooltip.querySelector(".local-time").textContent = DataService.getLocalTime(info.timezones);
            }
        }, 1000);
    },

    handleMouseMove(event) {
        // Smoothly follow cursor
        this.tooltip.style.left = (event.pageX) + "px";
        this.tooltip.style.top = (event.pageY) + "px";
    },

    handleMouseLeave(event, feature) {
        MapRenderer.highlightCountry(null);
        this.tooltip.classList.remove("visible");
        if(this.liveTimeInterval) clearInterval(this.liveTimeInterval);
    },

    handleCountryClick(event, feature) {
        this.playClickSound();
        if (!feature || !feature.id) return;
        
        if (event && event.pageX && event.pageY) {
            this.createRipple(event.pageX, event.pageY);
        }

        const featureId = parseInt(feature.id, 10);
        let info = null;
        for (let [key, val] of DataService.countriesData.entries()) {
            if (parseInt(key, 10) === featureId) {
                info = val; break;
            }
        }
        
        if (info) {
            MapRenderer.zoomToCountry(feature);
            setTimeout(() => this.openModal(info), 800); // Wait a bit for zoom to start
        }
    },

    updateTooltip(name, time, flagUrl) {
        this.tooltip.querySelector(".country-name").textContent = name;
        this.tooltip.querySelector(".local-time").textContent = time;
        const flagImg = this.tooltip.querySelector("#tt-flag");
        if (flagUrl) {
            flagImg.src = flagUrl;
            flagImg.style.display = "block";
        } else {
            flagImg.style.display = "none";
            // If no data available, show time as N/A
            if(time === "--:--:--") this.tooltip.querySelector(".local-time").textContent = "N/A";
        }
    },

    openModal(countryInfo) {
        const nameEl = document.getElementById("modal-name");
        nameEl.textContent = countryInfo.name.common;
        
        // Check if name is too long and decrease font size
        if (countryInfo.name.common.length > 20) {
            nameEl.style.fontSize = "1.3rem";
        } else {
            nameEl.style.fontSize = "1.8rem";
        }

        document.getElementById("modal-flag").src = countryInfo.flags?.svg || "";
        
        const capital = countryInfo.capital ? countryInfo.capital.join(", ") : "N/A";
        document.getElementById("modal-capital").textContent = capital;
        
        const pop = countryInfo.population ? countryInfo.population.toLocaleString() : "N/A";
        document.getElementById("modal-population").textContent = pop;
        
        let currency = "N/A";
        if (countryInfo.currencies) {
            currency = Object.values(countryInfo.currencies).map(c => `${c.name} (${c.symbol})`).join(", ");
        }
        document.getElementById("modal-currency").textContent = currency;
        
        const timezones = countryInfo.timezones ? countryInfo.timezones.join(", ") : "N/A";
        document.getElementById("modal-timezones").textContent = timezones;

        this.modal.classList.remove("hidden");
    },

    closeModal() {
        this.modal.classList.add("hidden");
    },

    setHomeCountry(cca3) {
        // Remove previous
        d3.selectAll(".country").classed("home-country", false);
        if (!cca3) return;
        
        let targetId = null;
        for (let [key, val] of DataService.countriesData.entries()) {
            if (val.cca3 === cca3) {
                targetId = parseInt(key, 10);
                break;
            }
        }
        
        if (targetId) {
            const el = d3.select(`#country-${targetId}`);
            if (!el.empty()) {
                el.classed("home-country", true);
                if(MapRenderer) el.raise(); // Pull it above standard grid
            }
        }
    },
    
    populateHomeCountrySelect() {
        const select = document.getElementById("home-country-select");
        if (!select) return;
        select.innerHTML = '<option value="">-- None --</option>';
        
        const sorted = [];
        DataService.countriesData.forEach(c => sorted.push(c));
        sorted.sort((a,b) => a.name.common.localeCompare(b.name.common));
        
        sorted.forEach(country => {
            const opt = document.createElement("option");
            opt.value = country.cca3;
            opt.textContent = country.name.common;
            select.appendChild(opt);
        });
    },

    initAudio() {
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.audioCtx = new AudioContext();
            }
        } catch(e) {
            console.warn("Web Audio API not supported", e);
        }
    },

    // Debounce hover sound a bit to prevent crazy overlap
    playHoverSound() {
        if (!this.animationsEnabled || !this.audioCtx) return;
        
        const now = Date.now();
        if (this.lastHoverTime && now - this.lastHoverTime < 50) return;
        this.lastHoverTime = now;
        
        try {
            // Resume context if suspended
            if(this.audioCtx.state === 'suspended') this.audioCtx.resume();
            
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.connect(gain);
            gain.connect(this.audioCtx.destination);
            
            osc.type = "sine";
            // Soft high pitch blip
            osc.frequency.setValueAtTime(800, this.audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1200, this.audioCtx.currentTime + 0.05);
            
            gain.gain.setValueAtTime(0.015, this.audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.1);
            
            osc.start();
            osc.stop(this.audioCtx.currentTime + 0.1);
        } catch(e) {}
    },

    playClickSound() {
        if (!this.animationsEnabled || !this.audioCtx) return;
        try {
            if(this.audioCtx.state === 'suspended') this.audioCtx.resume();
            
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.connect(gain);
            gain.connect(this.audioCtx.destination);
            
            osc.type = "triangle";
            // Sci-fi click sound
            osc.frequency.setValueAtTime(300, this.audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(100, this.audioCtx.currentTime + 0.15);
            
            gain.gain.setValueAtTime(0.08, this.audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.15);
            
            osc.start();
            osc.stop(this.audioCtx.currentTime + 0.15);
        } catch(e) {}
    },

    createRipple(x, y) {
        const ripple = document.createElement("div");
        ripple.className = "click-ripple";
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        const container = document.getElementById("map-container");
        if (container) container.appendChild(ripple);
        
        setTimeout(() => ripple.remove(), 600);
    }
};
